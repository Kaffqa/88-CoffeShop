import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { requireSession } from './lib/auth';
import { getTodayWIB } from './lib/fefo';

export const listWasteLogs = query({
  args: {
    token: v.string(),
    status: v.optional(v.union(v.literal('pending'), v.literal('approved'), v.literal('rejected'))),
    onlyMine: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token);
    const logs = args.status
      ? await ctx.db
          .query('waste_logs')
          .withIndex('by_status', (q) => q.eq('status', args.status!))
          .collect()
      : await ctx.db.query('waste_logs').collect();

    const ingredients = await ctx.db.query('ingredients').collect();
    const ingMap = new Map(ingredients.map((i) => [i._id, i]));
    const batches = await ctx.db.query('batches').collect();
    const batchMap = new Map(batches.map((b) => [b._id, b]));
    const users = await ctx.db.query('users').collect();
    const userMap = new Map(users.map((u) => [u._id, u]));

    return logs
      .filter((l) => (args.onlyMine ? l.reportedBy === user._id : true))
      .map((l) => {
        const ing = ingMap.get(l.ingredientId);
        const batch = batchMap.get(l.batchId);
        const reporter = userMap.get(l.reportedBy);
        const verifier = l.verifiedBy ? userMap.get(l.verifiedBy) : undefined;
        return {
          ...l,
          ingredientName: ing?.name ?? '-',
          baseUnit: ing?.baseUnit ?? '',
          batchCode: batch?.batchCode ?? '-',
          reporterName: reporter?.name ?? '-',
          verifierName: verifier?.name,
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const reportWaste = mutation({
  args: {
    token: v.string(),
    batchId: v.id('batches'),
    qty: v.number(),
    reasonCategory: v.union(v.literal('storage'), v.literal('preparation'), v.literal('serving')),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token, ['barista', 'supervisor']);
    const batch = await ctx.db.get(args.batchId);
    if (!batch) throw new Error('Batch tidak ditemukan.');
    if (args.qty <= 0) throw new Error('Jumlah waste harus > 0.');
    if (batch.availableQty < args.qty) {
      throw new Error(`Jumlah melebihi sisa stok batch (${batch.availableQty}).`);
    }

    const lossValue = Math.round(args.qty * batch.unitCost);

    // Pending hold (BR-07): tahan stok di reservedWasteQty
    await ctx.db.patch(batch._id, {
      availableQty: batch.availableQty - args.qty,
      reservedWasteQty: batch.reservedWasteQty + args.qty,
    });

    const id = await ctx.db.insert('waste_logs', {
      batchId: batch._id,
      ingredientId: batch.ingredientId,
      qty: args.qty,
      lossValue,
      reasonCategory: args.reasonCategory,
      notes: args.notes?.trim() || undefined,
      reportedBy: user._id,
      status: 'pending',
      createdAt: Date.now(),
    });

    return { id, lossValue };
  },
});

export const verifyWaste = mutation({
  args: {
    token: v.string(),
    wasteLogId: v.id('waste_logs'),
    decision: v.union(v.literal('approve'), v.literal('reject')),
    rejectionReason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireSession(ctx, args.token, ['supervisor']);
    const log = await ctx.db.get(args.wasteLogId);
    if (!log) throw new Error('Laporan waste tidak ditemukan.');
    if (log.status !== 'pending') throw new Error('Laporan ini sudah diverifikasi.');

    const batch = await ctx.db.get(log.batchId);
    if (!batch) throw new Error('Batch asal tidak ditemukan.');

    const now = Date.now();

    if (args.decision === 'reject') {
      if (!args.rejectionReason || !args.rejectionReason.trim()) {
        throw new Error('Alasan penolakan wajib diisi.');
      }
      // Auto-rollback (BR-07)
      const returnedQty = log.qty;
      const newAvailable = batch.availableQty + returnedQty;
      const newReserved = Math.max(0, batch.reservedWasteQty - returnedQty);
      const today = getTodayWIB();
      await ctx.db.patch(batch._id, {
        availableQty: newAvailable,
        reservedWasteQty: newReserved,
        status: batch.effectiveExpiryDate < today ? 'expired' : 'active',
      });
      await ctx.db.patch(log._id, {
        status: 'rejected',
        rejectionReason: args.rejectionReason.trim(),
        verifiedBy: user._id,
        verifiedAt: now,
      });
      return { ok: true, status: 'rejected' };
    }

    // Approve: pemotongan permanen
    const newReserved = Math.max(0, batch.reservedWasteQty - log.qty);
    const shouldDeplete = batch.availableQty <= 0 && newReserved <= 0;
    await ctx.db.patch(batch._id, {
      reservedWasteQty: newReserved,
      status: shouldDeplete ? 'depleted' : batch.status,
    });
    await ctx.db.patch(log._id, {
      status: 'approved',
      verifiedBy: user._id,
      verifiedAt: now,
    });
    await ctx.db.insert('stock_movements', {
      batchId: batch._id,
      ingredientId: batch.ingredientId,
      type: 'waste',
      qty: -log.qty,
      unitCostSnapshot: batch.unitCost,
      actorId: user._id,
      notes: `Waste disetujui (${log.reasonCategory})${log.notes ? `: ${log.notes}` : ''}`,
      createdAt: now,
    });

    return { ok: true, status: 'approved' };
  },
});
