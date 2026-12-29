import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { requireSession } from './lib/auth';
import {
  calcEffectiveExpiry,
  generateBatchCode,
  getBatchHealth,
  getTodayWIB,
} from './lib/fefo';

export const listFefoBatches = query({
  args: {
    token: v.string(),
    zone: v.optional(v.union(v.literal('dry_storage'), v.literal('chiller'), v.literal('freezer'))),
    includeAllStatuses: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token);
    const today = getTodayWIB();
    const ingredients = await ctx.db.query('ingredients').collect();
    const ingMap = new Map(ingredients.map((i) => [i._id, i]));

    const allBatches = await ctx.db.query('batches').collect();

    const filtered = allBatches.filter((b) => {
      const ing = ingMap.get(b.ingredientId);
      if (!ing) return false;
      if (args.zone && ing.storageZone !== args.zone) return false;
      if (args.includeAllStatuses) return true;
      return (b.status === 'active' || b.status === 'expired') && b.availableQty > 0;
    });

    const totalByIng = new Map<string, { qty: number; count: number }>();
    for (const b of allBatches) {
      if (b.status === 'active' && b.availableQty > 0 && b.effectiveExpiryDate >= today) {
        const cur = totalByIng.get(b.ingredientId) ?? { qty: 0, count: 0 };
        cur.qty += b.availableQty;
        cur.count += 1;
        totalByIng.set(b.ingredientId, cur);
      }
    }

    const enriched = filtered.map((b) => {
      const ing = ingMap.get(b.ingredientId)!;
      const { health, daysLeft } = getBatchHealth(b.effectiveExpiryDate, ing.storageZone, today);
      const effectiveStatus =
        b.status === 'active' && health === 'expired' ? 'expired' : b.status;
      const totals = totalByIng.get(b.ingredientId) ?? { qty: 0, count: 0 };
      return {
        ...b,
        effectiveStatus,
        health,
        daysLeft,
        ingredientName: ing.name,
        ingredientCategory: ing.category,
        storageZone: ing.storageZone,
        baseUnit: ing.baseUnit,
        purchaseUnitName: ing.purchaseUnitName,
        conversionQty: ing.conversionQty,
        openShelfLifeDays: ing.openShelfLifeDays,
        totalActiveIngredientQty: totals.qty,
        totalActiveBatchCount: totals.count,
        assetValue: b.availableQty * b.unitCost,
      };
    });

    return enriched.sort((a, b) => a.effectiveExpiryDate.localeCompare(b.effectiveExpiryDate));
  },
});

export const listPendingIncomingGroups = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor', 'barista']);
    const pending = await ctx.db
      .query('batches')
      .withIndex('by_status', (q) => q.eq('status', 'pending'))
      .collect();

    const ingredients = await ctx.db.query('ingredients').collect();
    const ingMap = new Map(ingredients.map((i) => [i._id, i]));
    const users = await ctx.db.query('users').collect();
    const userMap = new Map(users.map((u) => [u._id, u]));

    const groups = new Map<
      string,
      {
        groupId: string;
        ingredientId: string;
        ingredientName: string;
        storageZone: string;
        baseUnit: string;
        purchaseUnitName: string;
        conversionQty: number;
        submittedByName: string;
        createdAt: number;
        totalQty: number;
        totalCost: number;
        batches: typeof pending;
      }
    >();

    for (const b of pending) {
      const gid = b.incomingGroupId ?? b._id;
      const ing = ingMap.get(b.ingredientId);
      const user = userMap.get(b.submittedBy);
      if (!ing) continue;
      const existing = groups.get(gid) ?? {
        groupId: gid,
        ingredientId: ing._id,
        ingredientName: ing.name,
        storageZone: ing.storageZone,
        baseUnit: ing.baseUnit,
        purchaseUnitName: ing.purchaseUnitName,
        conversionQty: ing.conversionQty,
        submittedByName: user?.name ?? 'Staf',
        createdAt: b.createdAt,
        totalQty: 0,
        totalCost: 0,
        batches: [],
      };
      existing.totalQty += b.initialQty;
      existing.totalCost += b.initialQty * b.unitCost;
      existing.batches.push(b);
      groups.set(gid, existing);
    }

    return Array.from(groups.values()).sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const submitIncomingDraft = mutation({
  args: {
    token: v.string(),
    ingredientId: v.id('ingredients'),
    purchasePriceUsed: v.number(),
    rows: v.array(
      v.object({
        qtyPack: v.number(),
        packageExpiryDate: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token, ['barista', 'supervisor']);
    const ing = await ctx.db.get(args.ingredientId);
    if (!ing || !ing.isActive) throw new Error('Bahan tidak ditemukan atau tidak aktif.');
    if (args.purchasePriceUsed <= 0) throw new Error('Harga beli per kemasan harus > 0.');
    if (args.rows.length === 0) throw new Error('Tambahkan minimal 1 baris tanggal kedaluwarsa.');

    const existingForIng = await ctx.db
      .query('batches')
      .withIndex('by_ingredient', (q) => q.eq('ingredientId', args.ingredientId))
      .collect();
    let seq = existingForIng.length + 1;

    const unitCost = args.purchasePriceUsed / ing.conversionQty;
    const incomingGroupId = `INC-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const now = Date.now();
    const isDirectApprove = user.role === 'supervisor';
    const createdIds: string[] = [];

    for (const row of args.rows) {
      if (row.qtyPack <= 0) throw new Error('Jumlah kemasan harus > 0.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(row.packageExpiryDate)) {
        throw new Error('Format tanggal kedaluwarsa tidak valid.');
      }
      const totalBaseQty = Math.round(row.qtyPack * ing.conversionQty);
      const batchCode = generateBatchCode(ing.codePrefix, row.packageExpiryDate, seq++);
      const id = await ctx.db.insert('batches', {
        ingredientId: ing._id,
        incomingGroupId,
        batchCode,
        initialQty: totalBaseQty,
        availableQty: totalBaseQty,
        reservedWasteQty: 0,
        purchasePriceUsed: args.purchasePriceUsed,
        unitCost,
        packageExpiryDate: row.packageExpiryDate,
        effectiveExpiryDate: row.packageExpiryDate,
        isOpened: false,
        status: isDirectApprove ? 'active' : 'pending',
        submittedBy: user._id,
        verifiedBy: isDirectApprove ? user._id : undefined,
        createdAt: now,
      });
      createdIds.push(id);
      if (isDirectApprove) {
        await ctx.db.insert('stock_movements', {
          batchId: id,
          ingredientId: ing._id,
          type: 'in',
          qty: totalBaseQty,
          unitCostSnapshot: unitCost,
          actorId: user._id,
          notes: 'Input barang masuk langsung oleh Supervisor',
          createdAt: now,
        });
      }
    }

    return { createdIds, incomingGroupId, status: isDirectApprove ? 'active' : 'pending' };
  },
});

export const verifyIncomingBatch = mutation({
  args: {
    token: v.string(),
    batchId: v.id('batches'),
    action: v.union(v.literal('approve'), v.literal('correct_and_approve'), v.literal('reject')),
    correctedQty: v.optional(v.number()),
    correctedExpiryDate: v.optional(v.string()),
    correctedPurchasePrice: v.optional(v.number()),
    rejectionReason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token, ['supervisor']);
    const batch = await ctx.db.get(args.batchId);
    if (!batch) throw new Error('Batch tidak ditemukan.');
    if (batch.status !== 'pending') throw new Error('Batch ini sudah diproses.');
    const ing = await ctx.db.get(batch.ingredientId);
    if (!ing) throw new Error('Bahan tidak ditemukan.');

    if (args.action === 'reject') {
      if (!args.rejectionReason || !args.rejectionReason.trim()) {
        throw new Error('Alasan penolakan wajib diisi.');
      }
      await ctx.db.patch(batch._id, {
        status: 'rejected',
        rejectionReason: args.rejectionReason.trim(),
        verifiedBy: user._id,
      });
      return { ok: true, status: 'rejected' };
    }

    const finalQty =
      args.action === 'correct_and_approve' && args.correctedQty !== undefined
        ? args.correctedQty
        : batch.initialQty;
    const finalPrice =
      args.action === 'correct_and_approve' && args.correctedPurchasePrice !== undefined
        ? args.correctedPurchasePrice
        : batch.purchasePriceUsed;
    const finalExpiry =
      args.action === 'correct_and_approve' && args.correctedExpiryDate
        ? args.correctedExpiryDate
        : batch.packageExpiryDate;

    if (finalQty <= 0) throw new Error('Jumlah fisik harus > 0.');
    if (finalPrice <= 0) throw new Error('Harga beli harus > 0.');

    const snapshotUnitCost = finalPrice / ing.conversionQty;
    const today = getTodayWIB();
    const status = finalExpiry < today ? 'expired' : 'active';

    await ctx.db.patch(batch._id, {
      initialQty: finalQty,
      availableQty: finalQty,
      purchasePriceUsed: finalPrice,
      unitCost: snapshotUnitCost,
      packageExpiryDate: finalExpiry,
      effectiveExpiryDate: finalExpiry,
      status,
      verifiedBy: user._id,
    });

    await ctx.db.insert('stock_movements', {
      batchId: batch._id,
      ingredientId: ing._id,
      type: 'in',
      qty: finalQty,
      unitCostSnapshot: snapshotUnitCost,
      actorId: user._id,
      notes:
        args.action === 'correct_and_approve'
          ? 'Disahkan dengan koreksi oleh Supervisor'
          : 'Barang masuk disahkan oleh Supervisor',
      createdAt: Date.now(),
    });

    return { ok: true, status };
  },
});

export const markBatchOpened = mutation({
  args: {
    token: v.string(),
    batchId: v.id('batches'),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token, ['barista', 'supervisor']);
    const batch = await ctx.db.get(args.batchId);
    if (!batch) throw new Error('Batch tidak ditemukan.');
    if (batch.status !== 'active' || batch.availableQty <= 0) {
      throw new Error('Batch tidak aktif atau stok kosong.');
    }
    if (batch.isOpened) {
      throw new Error('Batch ini sudah berstatus Terbuka.');
    }
    const today = getTodayWIB();
    if (batch.effectiveExpiryDate < today) {
      throw new Error('Batch sudah kedaluwarsa dan tidak bisa dibuka.');
    }

    const ing = await ctx.db.get(batch.ingredientId);
    if (!ing) throw new Error('Bahan tidak ditemukan.');

    const newEffective = calcEffectiveExpiry(
      batch.packageExpiryDate,
      today,
      ing.openShelfLifeDays
    );
    const now = Date.now();

    // Multi-kemasan: pecah 1 kemasan menjadi sub-batch baru Terbuka (BR-01)
    if (batch.availableQty > ing.conversionQty) {
      const splitQty = ing.conversionQty;
      const remainQty = batch.availableQty - splitQty;
      const newCode = `${batch.batchCode}-B`;

      await ctx.db.patch(batch._id, {
        availableQty: remainQty,
      });

      const subBatchId = await ctx.db.insert('batches', {
        ingredientId: batch.ingredientId,
        parentBatchId: batch._id,
        batchCode: newCode,
        initialQty: splitQty,
        availableQty: splitQty,
        reservedWasteQty: 0,
        purchasePriceUsed: batch.purchasePriceUsed,
        unitCost: batch.unitCost,
        packageExpiryDate: batch.packageExpiryDate,
        openedAt: today,
        effectiveExpiryDate: newEffective,
        isOpened: true,
        status: 'active',
        submittedBy: user._id,
        verifiedBy: batch.verifiedBy,
        createdAt: now,
      });

      await ctx.db.insert('stock_movements', {
        batchId: batch._id,
        ingredientId: batch.ingredientId,
        type: 'split_out',
        qty: -splitQty,
        unitCostSnapshot: batch.unitCost,
        actorId: user._id,
        notes: `Auto-split kemasan dibuka → ${newCode}`,
        createdAt: now,
      });
      await ctx.db.insert('stock_movements', {
        batchId: subBatchId,
        ingredientId: batch.ingredientId,
        type: 'split_in',
        qty: splitQty,
        unitCostSnapshot: batch.unitCost,
        actorId: user._id,
        notes: `Sub-batch dibuka dari ${batch.batchCode}`,
        createdAt: now,
      });

      return { split: true, subBatchId, batchCode: newCode, effectiveExpiryDate: newEffective };
    }

    // Kemasan tunggal: langsung tandai dibuka
    await ctx.db.patch(batch._id, {
      isOpened: true,
      openedAt: today,
      effectiveExpiryDate: newEffective,
    });

    return { split: false, subBatchId: batch._id, batchCode: batch.batchCode, effectiveExpiryDate: newEffective };
  },
});

export const consumeBatch = mutation({
  args: {
    token: v.string(),
    batchId: v.id('batches'),
    qty: v.number(),
    skipFefoReason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token, ['barista', 'supervisor']);
    const batch = await ctx.db.get(args.batchId);
    if (!batch) throw new Error('Batch tidak ditemukan.');
    if (args.qty <= 0) throw new Error('Jumlah pemakaian harus > 0.');
    const today = getTodayWIB();
    if (batch.effectiveExpiryDate < today || batch.status === 'expired') {
      throw new Error('Batch sudah kedaluwarsa. Pindahkan ke Food Waste Log.');
    }
    if (batch.status !== 'active' || batch.availableQty < args.qty) {
      throw new Error('Stok batch tidak mencukupi.');
    }

    const newQty = batch.availableQty - args.qty;
    await ctx.db.patch(batch._id, {
      availableQty: newQty,
      status: newQty <= 0 && batch.reservedWasteQty <= 0 ? 'depleted' : 'active',
    });

    const movementId = await ctx.db.insert('stock_movements', {
      batchId: batch._id,
      ingredientId: batch.ingredientId,
      type: 'out_regular',
      qty: -args.qty,
      unitCostSnapshot: batch.unitCost,
      actorId: user._id,
      notes: args.skipFefoReason?.trim()
        ? `Lompat urutan FEFO: ${args.skipFefoReason.trim()}`
        : 'Pemakaian reguler FEFO',
      createdAt: Date.now(),
    });

    return { ok: true, movementId, remainingQty: newQty };
  },
});

export const undoMovement = mutation({
  args: {
    token: v.string(),
    movementId: v.id('stock_movements'),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token, ['barista', 'supervisor']);
    const mv = await ctx.db.get(args.movementId);
    if (!mv) throw new Error('Mutasi tidak ditemukan.');

    const ageMs = Date.now() - mv.createdAt;
    if (user.role === 'barista') {
      if (mv.actorId !== user._id) throw new Error('Hanya bisa membatalkan aksi milik sendiri.');
      if (ageMs > 60_000) throw new Error('Batas waktu batal sudah lewat. Hubungi Supervisor.');
    }

    if (mv.type !== 'out_regular' && mv.type !== 'out_promo') {
      throw new Error('Hanya pemakaian atau promo terjual yang dapat dibatalkan cepat.');
    }

    const batch = await ctx.db.get(mv.batchId);
    if (!batch) throw new Error('Batch asal tidak ditemukan.');

    const restoreQty = Math.abs(mv.qty);
    await ctx.db.patch(batch._id, {
      availableQty: batch.availableQty + restoreQty,
      status: batch.effectiveExpiryDate < getTodayWIB() ? 'expired' : 'active',
    });

    await ctx.db.insert('stock_movements', {
      batchId: batch._id,
      ingredientId: batch.ingredientId,
      type: 'undo',
      qty: restoreQty,
      unitCostSnapshot: mv.unitCostSnapshot,
      actorId: user._id,
      notes: `Batalkan mutasi ${mv.type}`,
      createdAt: Date.now(),
    });

    return { ok: true, restoredQty: restoreQty };
  },
});

export const listRecentMovements = query({
  args: {
    token: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token);
    const movements = await ctx.db
      .query('stock_movements')
      .withIndex('by_createdAt')
      .order('desc')
      .take(args.limit ?? 50);

    const ingredients = await ctx.db.query('ingredients').collect();
    const ingMap = new Map(ingredients.map((i) => [i._id, i]));
    const batches = await ctx.db.query('batches').collect();
    const batchMap = new Map(batches.map((b) => [b._id, b]));
    const users = await ctx.db.query('users').collect();
    const userMap = new Map(users.map((u) => [u._id, u]));

    return movements.map((m) => ({
      ...m,
      ingredientName: ingMap.get(m.ingredientId)?.name ?? '-',
      baseUnit: ingMap.get(m.ingredientId)?.baseUnit ?? '',
      batchCode: batchMap.get(m.batchId)?.batchCode ?? '-',
      actorName: userMap.get(m.actorId)?.name ?? 'Sistem',
    }));
  },
});
