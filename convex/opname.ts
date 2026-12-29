import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { requireSession } from './lib/auth';
import { generateBatchCode, getTodayWIB } from './lib/fefo';

export const listOpnameHistory = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor', 'owner']);
    const items = await ctx.db.query('stock_opnames').collect();
    const ingredients = await ctx.db.query('ingredients').collect();
    const ingMap = new Map(ingredients.map((i) => [i._id, i]));
    const users = await ctx.db.query('users').collect();
    const userMap = new Map(users.map((u) => [u._id, u]));

    return items
      .map((o) => ({
        ...o,
        ingredientName: ingMap.get(o.ingredientId)?.name ?? '-',
        baseUnit: ingMap.get(o.ingredientId)?.baseUnit ?? '',
        checkedByName: userMap.get(o.checkedBy)?.name ?? '-',
      }))
      .sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const confirmOpnameAdjustment = mutation({
  args: {
    token: v.string(),
    ingredientId: v.id('ingredients'),
    physicalQty: v.number(),
    notes: v.string(),
    targetBatchId: v.optional(v.id('batches')),
    newBatchExpiryDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token, ['supervisor']);
    const ing = await ctx.db.get(args.ingredientId);
    if (!ing) throw new Error('Bahan tidak ditemukan.');
    if (args.physicalQty < 0) throw new Error('Stok fisik tidak boleh negatif.');
    if (!args.notes.trim()) throw new Error('Catatan alasan selisih wajib diisi.');

    const today = getTodayWIB();
    const ingBatches = await ctx.db
      .query('batches')
      .withIndex('by_ingredient', (q) => q.eq('ingredientId', ing._id))
      .collect();
    const activeBatches = ingBatches
      .filter((b) => b.status === 'active' && b.availableQty > 0 && b.effectiveExpiryDate >= today)
      .sort((a, b) => a.effectiveExpiryDate.localeCompare(b.effectiveExpiryDate));

    const systemQty = activeBatches.reduce((sum, b) => sum + b.availableQty, 0);
    const differenceQty = args.physicalQty - systemQty;
    const now = Date.now();

    let adjustedBatchId: typeof args.targetBatchId = undefined;
    let differenceValue = 0;

    if (differenceQty < 0) {
      // Selisih kurang: potong batch pilihan Supervisor atau FEFO terawal
      let need = Math.abs(differenceQty);
      const ordered = args.targetBatchId
        ? [
            ...activeBatches.filter((b) => b._id === args.targetBatchId),
            ...activeBatches.filter((b) => b._id !== args.targetBatchId),
          ]
        : activeBatches;

      for (const b of ordered) {
        if (need <= 0) break;
        const take = Math.min(b.availableQty, need);
        const rem = b.availableQty - take;
        await ctx.db.patch(b._id, {
          availableQty: rem,
          status: rem <= 0 && b.reservedWasteQty <= 0 ? 'depleted' : 'active',
        });
        adjustedBatchId = b._id;
        differenceValue += take * b.unitCost;
        need -= take;

        await ctx.db.insert('stock_movements', {
          batchId: b._id,
          ingredientId: ing._id,
          type: 'opname_adjustment',
          qty: -take,
          unitCostSnapshot: b.unitCost,
          actorId: user._id,
          notes: `Stock Opname (kurang): ${args.notes.trim()}`,
          createdAt: now,
        });
      }
    } else if (differenceQty > 0) {
      // Selisih lebih: buat batch penyesuaian baru (sesuai keputusan deep grill-me)
      if (!args.newBatchExpiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(args.newBatchExpiryDate)) {
        throw new Error('Selisih lebih wajib mengisi tanggal kedaluwarsa fisik untuk batch baru.');
      }
      const batchCode = generateBatchCode(ing.codePrefix, args.newBatchExpiryDate, ingBatches.length + 1);
      const newBatchId = await ctx.db.insert('batches', {
        ingredientId: ing._id,
        batchCode: `${batchCode}-OPN`,
        initialQty: differenceQty,
        availableQty: differenceQty,
        reservedWasteQty: 0,
        purchasePriceUsed: ing.defaultPurchasePrice,
        unitCost: ing.unitCost,
        packageExpiryDate: args.newBatchExpiryDate,
        effectiveExpiryDate: args.newBatchExpiryDate,
        isOpened: false,
        status: 'active',
        submittedBy: user._id,
        verifiedBy: user._id,
        createdAt: now,
      });
      adjustedBatchId = newBatchId;
      differenceValue = differenceQty * ing.unitCost;

      await ctx.db.insert('stock_movements', {
        batchId: newBatchId,
        ingredientId: ing._id,
        type: 'opname_adjustment',
        qty: differenceQty,
        unitCostSnapshot: ing.unitCost,
        actorId: user._id,
        notes: `Stock Opname (lebih - batch baru): ${args.notes.trim()}`,
        createdAt: now,
      });
    }

    const opnameId = await ctx.db.insert('stock_opnames', {
      ingredientId: ing._id,
      adjustedBatchId,
      systemQty,
      physicalQty: args.physicalQty,
      differenceQty,
      differenceValue: Math.round(differenceValue),
      notes: args.notes.trim(),
      newBatchExpiryDate: args.newBatchExpiryDate,
      status: 'confirmed',
      checkedBy: user._id,
      createdAt: now,
      confirmedAt: now,
    });

    return { opnameId, differenceQty, differenceValue: Math.round(differenceValue) };
  },
});
