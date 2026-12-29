import { query } from './_generated/server';
import { v } from 'convex/values';
import { requireSession } from './lib/auth';
import { addDaysISO, getBatchHealth, getTodayWIB } from './lib/fefo';

export const getSupervisorDashboardSummary = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor', 'owner']);
    const today = getTodayWIB();
    const ingredients = await ctx.db.query('ingredients').collect();
    const ingMap = new Map(ingredients.map((i) => [i._id, i]));
    const batches = await ctx.db.query('batches').collect();
    const wasteLogs = await ctx.db.query('waste_logs').collect();

    const activeByIng = new Map<string, number>();
    const criticalAlerts: Array<{
      batchId: string;
      batchCode: string;
      ingredientName: string;
      storageZone: string;
      daysLeft: number;
      effectiveExpiryDate: string;
      openedAt?: string;
      availableQty: number;
      baseUnit: string;
      isExpired: boolean;
    }> = [];

    let pendingIncomingCount = 0;

    for (const b of batches) {
      if (b.status === 'pending') {
        pendingIncomingCount += 1;
        continue;
      }
      if (b.status !== 'active' && b.status !== 'expired') continue;
      const ing = ingMap.get(b.ingredientId);
      if (!ing) continue;
      const { health, daysLeft } = getBatchHealth(b.effectiveExpiryDate, ing.storageZone, today);
      if (b.availableQty > 0 && health !== 'expired') {
        activeByIng.set(ing._id, (activeByIng.get(ing._id) ?? 0) + b.availableQty);
      }
      if (b.availableQty > 0 && (health === 'critical' || health === 'expired')) {
        criticalAlerts.push({
          batchId: b._id,
          batchCode: b.batchCode,
          ingredientName: ing.name,
          storageZone: ing.storageZone,
          daysLeft,
          effectiveExpiryDate: b.effectiveExpiryDate,
          openedAt: b.openedAt,
          availableQty: b.availableQty,
          baseUnit: ing.baseUnit,
          isExpired: health === 'expired',
        });
      }
    }

    const lowStockItems = ingredients
      .filter((ing) => ing.isActive)
      .map((ing) => ({
        _id: ing._id,
        name: ing.name,
        storageZone: ing.storageZone,
        baseUnit: ing.baseUnit,
        reorderPoint: ing.reorderPoint,
        availableQty: activeByIng.get(ing._id) ?? 0,
      }))
      .filter((i) => i.availableQty <= i.reorderPoint);

    const startOfTodayMs = new Date(`${today}T00:00:00+07:00`).getTime();
    const wasteToday = wasteLogs
      .filter((w) => w.status === 'approved' && (w.verifiedAt ?? w.createdAt) >= startOfTodayMs)
      .reduce((sum, w) => sum + w.lossValue, 0);
    const pendingWasteCount = wasteLogs.filter((w) => w.status === 'pending').length;

    return {
      criticalCount: criticalAlerts.length,
      lowStockCount: lowStockItems.length,
      pendingIncomingCount,
      pendingWasteCount,
      wasteToday,
      criticalAlerts: criticalAlerts.sort((a, b) => a.daysLeft - b.daysLeft),
      lowStockItems,
    };
  },
});

export const getOwnerDashboardKPIs = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['owner', 'supervisor']);
    const today = getTodayWIB();
    const ingredients = await ctx.db.query('ingredients').collect();
    const ingMap = new Map(ingredients.map((i) => [i._id, i]));
    const batches = await ctx.db.query('batches').collect();
    const promos = await ctx.db.query('promo_bundles').collect();
    const wasteLogs = await ctx.db.query('waste_logs').collect();

    let activeAssetValue = 0;
    let unrecordedExpiredLoss = 0;
    const assetByZone: Record<'chiller' | 'freezer' | 'dry_storage', number> = {
      chiller: 0,
      freezer: 0,
      dry_storage: 0,
    };

    for (const b of batches) {
      if (b.status !== 'active' && b.status !== 'expired') continue;
      if (b.availableQty <= 0) continue;
      const ing = ingMap.get(b.ingredientId);
      if (!ing) continue;
      const value = Math.round(b.availableQty * b.unitCost);
      // BR-04: Pisahkan valuasi aset aktif vs batch kedaluwarsa belum tercatat waste
      if (b.effectiveExpiryDate < today || b.status === 'expired') {
        unrecordedExpiredLoss += value;
      } else {
        activeAssetValue += value;
        assetByZone[ing.storageZone] += value;
      }
    }

    const savedPromoValue = promos.reduce((sum, p) => sum + p.savedValueTotal, 0);
    const verifiedWasteLoss = wasteLogs
      .filter((w) => w.status === 'approved')
      .reduce((sum, w) => sum + w.lossValue, 0);

    // Waste trend 7 hari terakhir
    const trendDays: Array<{ date: string; label: string; waste: number; promoSaved: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const iso = addDaysISO(today, -i);
      const start = new Date(`${iso}T00:00:00+07:00`).getTime();
      const end = start + 86400000;
      const dayWaste = wasteLogs
        .filter((w) => w.status === 'approved' && w.createdAt >= start && w.createdAt < end)
        .reduce((s, w) => s + w.lossValue, 0);
      trendDays.push({
        date: iso,
        label: iso.slice(5),
        waste: dayWaste,
        promoSaved: 0,
      });
    }

    const movements = await ctx.db.query('stock_movements').collect();
    for (const m of movements) {
      if (m.type !== 'out_promo') continue;
      const d = new Date(m.createdAt + 7 * 3600000).toISOString().slice(0, 10);
      const bucket = trendDays.find((t) => t.date === d);
      if (bucket) {
        bucket.promoSaved += Math.round(Math.abs(m.qty) * m.unitCostSnapshot);
      }
    }

    return {
      activeAssetValue,
      unrecordedExpiredLoss,
      savedPromoValue,
      verifiedWasteLoss,
      assetByZone: [
        { zone: 'Chiller', value: assetByZone.chiller, fill: '#4A2C17' },
        { zone: 'Freezer', value: assetByZone.freezer, fill: '#96591F' },
        { zone: 'Dry Storage', value: assetByZone.dry_storage, fill: '#C8A98A' },
      ],
      trendDays,
      activePromoCount: promos.filter((p) => p.status === 'active').length,
      closedPromoCount: promos.filter((p) => p.status === 'closed').length,
    };
  },
});

export const getExportDataset = query({
  args: {
    token: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    category: v.optional(v.union(v.literal('minuman'), v.literal('snack'), v.literal('makanan'))),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['owner', 'supervisor']);
    const startMs = new Date(`${args.startDate}T00:00:00+07:00`).getTime();
    const endMs = new Date(`${args.endDate}T23:59:59+07:00`).getTime();

    const ingredients = await ctx.db.query('ingredients').collect();
    const ingMap = new Map(ingredients.map((i) => [i._id, i]));
    const batches = await ctx.db.query('batches').collect();
    const batchMap = new Map(batches.map((b) => [b._id, b]));
    const users = await ctx.db.query('users').collect();
    const userMap = new Map(users.map((u) => [u._id, u]));

    const movements = (await ctx.db.query('stock_movements').collect())
      .filter((m) => {
        if (m.createdAt < startMs || m.createdAt > endMs) return false;
        const ing = ingMap.get(m.ingredientId);
        if (args.category && ing?.category !== args.category) return false;
        return true;
      })
      .map((m) => ({
        createdAt: m.createdAt,
        batchCode: batchMap.get(m.batchId)?.batchCode ?? '-',
        ingredientName: ingMap.get(m.ingredientId)?.name ?? '-',
        category: ingMap.get(m.ingredientId)?.category ?? '-',
        type: m.type,
        qty: m.qty,
        baseUnit: ingMap.get(m.ingredientId)?.baseUnit ?? '',
        value: Math.round(Math.abs(m.qty) * m.unitCostSnapshot),
        actorName: userMap.get(m.actorId)?.name ?? '-',
        notes: m.notes ?? '',
      }))
      .sort((a, b) => b.createdAt - a.createdAt);

    const wasteLogs = (await ctx.db.query('waste_logs').collect())
      .filter((w) => {
        if (w.createdAt < startMs || w.createdAt > endMs) return false;
        const ing = ingMap.get(w.ingredientId);
        if (args.category && ing?.category !== args.category) return false;
        return true;
      })
      .map((w) => ({
        createdAt: w.createdAt,
        batchCode: batchMap.get(w.batchId)?.batchCode ?? '-',
        ingredientName: ingMap.get(w.ingredientId)?.name ?? '-',
        qty: w.qty,
        baseUnit: ingMap.get(w.ingredientId)?.baseUnit ?? '',
        lossValue: w.lossValue,
        reasonCategory: w.reasonCategory,
        status: w.status,
        notes: w.notes ?? '',
        reporterName: userMap.get(w.reportedBy)?.name ?? '-',
        rejectionReason: w.rejectionReason ?? '',
      }))
      .sort((a, b) => b.createdAt - a.createdAt);

    const promos = (await ctx.db.query('promo_bundles').collect())
      .filter((p) => {
        if (p.createdAt < startMs || p.createdAt > endMs) return false;
        const ing = ingMap.get(p.ingredientId);
        if (args.category && ing?.category !== args.category) return false;
        return true;
      })
      .map((p) => ({
        title: p.title,
        ingredientName: ingMap.get(p.ingredientId)?.name ?? '-',
        normalPrice: p.normalPrice,
        minSafePrice: p.minSafePrice,
        promoPrice: p.promoPrice,
        soldCount: p.soldCount,
        savedValueTotal: p.savedValueTotal,
        status: p.status,
      }));

    return { movements, wasteLogs, promos };
  },
});
