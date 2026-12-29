import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { requireSession } from './lib/auth';
import { generatePromoCopy, getBatchHealth, getTodayWIB } from './lib/fefo';

export const getPromoRecommendations = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor', 'owner']);
    const today = getTodayWIB();
    const ingredients = await ctx.db.query('ingredients').collect();
    const ingMap = new Map(ingredients.map((i) => [i._id, i]));
    const menus = await ctx.db
      .query('companion_menus')
      .withIndex('by_active', (q) => q.eq('isActive', true))
      .collect();
    const activeBatches = await ctx.db
      .query('batches')
      .withIndex('by_status', (q) => q.eq('status', 'active'))
      .collect();

    const criticalBatches = activeBatches
      .map((b) => {
        const ing = ingMap.get(b.ingredientId);
        if (!ing || b.availableQty <= 0) return null;
        const { health, daysLeft } = getBatchHealth(b.effectiveExpiryDate, ing.storageZone, today);
        if (health !== 'critical') return null;
        return {
          ...b,
          daysLeft,
          ingredientName: ing.name,
          storageZone: ing.storageZone,
          baseUnit: ing.baseUnit,
          defaultCriticalQty: ing.baseUnit === 'ml' ? 200 : ing.baseUnit === 'gram' ? 150 : 1,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    return { criticalBatches, companionMenus: menus };
  },
});

export const listPromoBundles = query({
  args: {
    token: v.string(),
    status: v.optional(v.union(v.literal('active'), v.literal('closed'))),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token);
    const today = getTodayWIB();
    const promos = args.status
      ? await ctx.db
          .query('promo_bundles')
          .withIndex('by_status', (q) => q.eq('status', args.status!))
          .collect()
      : await ctx.db.query('promo_bundles').collect();

    const ingredients = await ctx.db.query('ingredients').collect();
    const ingMap = new Map(ingredients.map((i) => [i._id, i]));
    const batches = await ctx.db.query('batches').collect();
    const batchMap = new Map(batches.map((b) => [b._id, b]));
    const menus = await ctx.db.query('companion_menus').collect();
    const menuMap = new Map(menus.map((m) => [m._id, m]));

    return promos
      .map((p) => {
        const ing = ingMap.get(p.ingredientId);
        const batch = batchMap.get(p.criticalBatchId);
        const menu = menuMap.get(p.companionMenuId);
        const isExpired = batch ? batch.effectiveExpiryDate < today : true;
        const estimatedPacksLeft =
          batch && p.criticalQtyPerPack > 0 && !isExpired
            ? Math.floor(batch.availableQty / p.criticalQtyPerPack)
            : 0;
        const health =
          batch && ing ? getBatchHealth(batch.effectiveExpiryDate, ing.storageZone, today) : null;
        return {
          ...p,
          ingredientName: ing?.name ?? '-',
          baseUnit: ing?.baseUnit ?? '',
          batchCode: batch?.batchCode ?? '-',
          batchAvailableQty: batch?.availableQty ?? 0,
          batchExpiryDate: batch?.effectiveExpiryDate ?? '',
          daysLeft: health?.daysLeft ?? -1,
          isBatchExpired: isExpired,
          companionMenuName: menu?.menuName ?? '-',
          estimatedPacksLeft,
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const createPromoBundle = mutation({
  args: {
    token: v.string(),
    title: v.string(),
    criticalBatchId: v.id('batches'),
    criticalQtyPerPack: v.number(),
    companionMenuId: v.id('companion_menus'),
    promoPrice: v.number(),
    normalPrice: v.number(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token, ['supervisor']);
    const batch = await ctx.db.get(args.criticalBatchId);
    if (!batch || batch.status !== 'active') throw new Error('Batch kritis tidak aktif.');
    const today = getTodayWIB();
    if (batch.effectiveExpiryDate < today) {
      throw new Error('Batch sudah kedaluwarsa, tidak bisa dijadikan promo.');
    }
    const ing = await ctx.db.get(batch.ingredientId);
    const menu = await ctx.db.get(args.companionMenuId);
    if (!ing || !menu) throw new Error('Bahan atau menu pendamping tidak ditemukan.');
    if (args.criticalQtyPerPack <= 0) throw new Error('Takaran bahan kritis harus > 0.');

    const minSafePrice = Math.round(args.criticalQtyPerPack * batch.unitCost + menu.estimatedCost);
    if (args.promoPrice < minSafePrice) {
      throw new Error(
        `Harga promo tidak boleh di bawah batas minimum aman (Rp${minSafePrice.toLocaleString('id-ID')}).`
      );
    }

    const { daysLeft } = getBatchHealth(batch.effectiveExpiryDate, ing.storageZone, today);
    const copyText = generatePromoCopy({
      title: args.title.trim(),
      normalPrice: args.normalPrice,
      promoPrice: args.promoPrice,
      expiresInDays: daysLeft,
    });

    const id = await ctx.db.insert('promo_bundles', {
      title: args.title.trim(),
      criticalBatchId: batch._id,
      ingredientId: ing._id,
      criticalQtyPerPack: args.criticalQtyPerPack,
      companionMenuId: menu._id,
      normalPrice: args.normalPrice,
      minSafePrice,
      promoPrice: args.promoPrice,
      promoCopyText: copyText,
      soldCount: 0,
      savedValueTotal: 0,
      status: 'active',
      createdBy: user._id,
      createdAt: Date.now(),
    });

    return { id, minSafePrice, promoCopyText: copyText };
  },
});

export const togglePromoStatus = mutation({
  args: {
    token: v.string(),
    promoId: v.id('promo_bundles'),
    status: v.union(v.literal('active'), v.literal('closed')),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor']);
    const promo = await ctx.db.get(args.promoId);
    if (!promo) throw new Error('Promo tidak ditemukan.');
    if (args.status === 'active') {
      const batch = await ctx.db.get(promo.criticalBatchId);
      if (!batch || batch.effectiveExpiryDate < getTodayWIB() || batch.availableQty <= 0) {
        throw new Error('Tidak dapat mengaktifkan promo karena batch sudah kedaluwarsa atau habis.');
      }
    }
    await ctx.db.patch(promo._id, { status: args.status });
    return { ok: true };
  },
});

export const recordPromoSale = mutation({
  args: {
    token: v.string(),
    promoId: v.id('promo_bundles'),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token, ['barista', 'supervisor']);
    const promo = await ctx.db.get(args.promoId);
    if (!promo || promo.status !== 'active') throw new Error('Promo sudah tidak aktif.');

    const today = getTodayWIB();
    const primaryBatch = await ctx.db.get(promo.criticalBatchId);
    if (!primaryBatch) throw new Error('Batch kritis tidak ditemukan.');

    // Auto-close jika batch kritis sudah expired
    if (primaryBatch.effectiveExpiryDate < today || primaryBatch.status === 'expired') {
      await ctx.db.patch(promo._id, { status: 'closed' });
      throw new Error('Batch kritis sudah kedaluwarsa. Promo otomatis ditutup.');
    }

    let need = promo.criticalQtyPerPack;
    let savedValue = 0;
    const now = Date.now();
    let lastMovementId: string | null = null;
    let autoClosed = false;

    const takePrimary = Math.min(primaryBatch.availableQty, need);
    if (takePrimary > 0) {
      const remain = primaryBatch.availableQty - takePrimary;
      await ctx.db.patch(primaryBatch._id, {
        availableQty: remain,
        status: remain <= 0 && primaryBatch.reservedWasteQty <= 0 ? 'depleted' : 'active',
      });
      savedValue += takePrimary * primaryBatch.unitCost;
      need -= takePrimary;
      lastMovementId = await ctx.db.insert('stock_movements', {
        batchId: primaryBatch._id,
        ingredientId: promo.ingredientId,
        type: 'out_promo',
        qty: -takePrimary,
        unitCostSnapshot: primaryBatch.unitCost,
        actorId: user._id,
        notes: `Promo terjual: ${promo.title}`,
        createdAt: now,
      });
    }

    // Auto-split ke batch FEFO berikutnya jika kurang & auto-close (BR-06)
    if (need > 0) {
      autoClosed = true;
      const allBatches = await ctx.db
        .query('batches')
        .withIndex('by_ingredient', (q) => q.eq('ingredientId', promo.ingredientId))
        .collect();
      const nextBatches = allBatches
        .filter(
          (b) =>
            b._id !== primaryBatch._id &&
            b.status === 'active' &&
            b.availableQty > 0 &&
            b.effectiveExpiryDate >= today
        )
        .sort((a, b) => a.effectiveExpiryDate.localeCompare(b.effectiveExpiryDate));

      for (const nb of nextBatches) {
        if (need <= 0) break;
        const take = Math.min(nb.availableQty, need);
        const rem = nb.availableQty - take;
        await ctx.db.patch(nb._id, {
          availableQty: rem,
          status: rem <= 0 && nb.reservedWasteQty <= 0 ? 'depleted' : 'active',
        });
        savedValue += take * nb.unitCost;
        need -= take;
        lastMovementId = await ctx.db.insert('stock_movements', {
          batchId: nb._id,
          ingredientId: promo.ingredientId,
          type: 'out_promo',
          qty: -take,
          unitCostSnapshot: nb.unitCost,
          actorId: user._id,
          notes: `Promo terjual (auto-split): ${promo.title}`,
          createdAt: now,
        });
      }
    }

    const updatedPrimary = await ctx.db.get(primaryBatch._id);
    if (!updatedPrimary || updatedPrimary.availableQty <= 0) {
      autoClosed = true;
    }

    await ctx.db.patch(promo._id, {
      soldCount: promo.soldCount + 1,
      savedValueTotal: Math.round(promo.savedValueTotal + savedValue),
      status: autoClosed ? 'closed' : 'active',
    });

    return {
      ok: true,
      autoClosed,
      movementId: lastMovementId,
      savedValue: Math.round(savedValue),
    };
  },
});
