import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { requireSession } from './lib/auth';
import { getTodayWIB } from './lib/fefo';

export const listIngredients = query({
  args: {
    token: v.string(),
    zone: v.optional(v.union(v.literal('dry_storage'), v.literal('chiller'), v.literal('freezer'))),
    includeInactive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token);
    const today = getTodayWIB();
    const ingredients = args.zone
      ? await ctx.db
          .query('ingredients')
          .withIndex('by_zone', (q) => q.eq('storageZone', args.zone!))
          .collect()
      : await ctx.db.query('ingredients').collect();

    const activeBatches = await ctx.db
      .query('batches')
      .withIndex('by_status', (q) => q.eq('status', 'active'))
      .collect();

    const stockByIngredient = new Map<string, { qty: number; batchCount: number }>();
    for (const b of activeBatches) {
      if (b.effectiveExpiryDate < today || b.availableQty <= 0) continue;
      const cur = stockByIngredient.get(b.ingredientId) ?? { qty: 0, batchCount: 0 };
      cur.qty += b.availableQty;
      cur.batchCount += 1;
      stockByIngredient.set(b.ingredientId, cur);
    }

    return ingredients
      .filter((ing) => (args.includeInactive ? true : ing.isActive))
      .map((ing) => {
        const stock = stockByIngredient.get(ing._id) ?? { qty: 0, batchCount: 0 };
        return {
          ...ing,
          totalActiveQty: stock.qty,
          activeBatchCount: stock.batchCount,
          isLowStock: stock.qty <= ing.reorderPoint,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  },
});

export const createIngredient = mutation({
  args: {
    token: v.string(),
    name: v.string(),
    codePrefix: v.string(),
    category: v.union(v.literal('minuman'), v.literal('snack'), v.literal('makanan')),
    storageZone: v.union(v.literal('dry_storage'), v.literal('chiller'), v.literal('freezer')),
    baseUnit: v.union(v.literal('ml'), v.literal('gram'), v.literal('butir'), v.literal('pcs')),
    purchaseUnitName: v.string(),
    conversionQty: v.number(),
    defaultPurchasePrice: v.number(),
    reorderPoint: v.number(),
    openShelfLifeDays: v.number(),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor']);
    if (!args.name.trim()) throw new Error('Nama bahan wajib diisi.');
    if (!args.codePrefix.trim() || args.codePrefix.trim().length > 5) {
      throw new Error('Prefix kode batch 1–5 huruf.');
    }
    if (args.conversionQty <= 0) throw new Error('Isi per kemasan harus > 0.');
    if (args.defaultPurchasePrice <= 0) throw new Error('Harga beli harus > 0.');
    if (args.reorderPoint < 0) throw new Error('Batas minimum tidak boleh negatif.');
    if (args.openShelfLifeDays < 0) throw new Error('Masa simpan buka tidak boleh negatif.');

    const unitCost = args.defaultPurchasePrice / args.conversionQty;
    const id = await ctx.db.insert('ingredients', {
      name: args.name.trim(),
      codePrefix: args.codePrefix.trim().toUpperCase(),
      category: args.category,
      storageZone: args.storageZone,
      baseUnit: args.baseUnit,
      purchaseUnitName: args.purchaseUnitName.trim(),
      conversionQty: args.conversionQty,
      defaultPurchasePrice: args.defaultPurchasePrice,
      unitCost,
      reorderPoint: args.reorderPoint,
      openShelfLifeDays: args.openShelfLifeDays,
      isActive: true,
    });
    return { id };
  },
});

export const updateIngredient = mutation({
  args: {
    token: v.string(),
    id: v.id('ingredients'),
    name: v.string(),
    codePrefix: v.string(),
    category: v.union(v.literal('minuman'), v.literal('snack'), v.literal('makanan')),
    storageZone: v.union(v.literal('dry_storage'), v.literal('chiller'), v.literal('freezer')),
    baseUnit: v.union(v.literal('ml'), v.literal('gram'), v.literal('butir'), v.literal('pcs')),
    purchaseUnitName: v.string(),
    conversionQty: v.number(),
    defaultPurchasePrice: v.number(),
    reorderPoint: v.number(),
    openShelfLifeDays: v.number(),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor']);
    const existing = await ctx.db.get(args.id);
    if (!existing) throw new Error('Bahan tidak ditemukan.');
    if (args.conversionQty <= 0) throw new Error('Isi per kemasan harus > 0.');
    if (args.defaultPurchasePrice <= 0) throw new Error('Harga beli harus > 0.');
    if (args.reorderPoint < 0) throw new Error('Batas minimum tidak boleh negatif.');
    if (args.openShelfLifeDays < 0) throw new Error('Masa simpan buka tidak boleh negatif.');

    await ctx.db.patch(args.id, {
      name: args.name.trim(),
      codePrefix: args.codePrefix.trim().toUpperCase(),
      category: args.category,
      storageZone: args.storageZone,
      baseUnit: args.baseUnit,
      purchaseUnitName: args.purchaseUnitName.trim(),
      conversionQty: args.conversionQty,
      defaultPurchasePrice: args.defaultPurchasePrice,
      unitCost: args.defaultPurchasePrice / args.conversionQty,
      reorderPoint: args.reorderPoint,
      openShelfLifeDays: args.openShelfLifeDays,
    });
    return { ok: true };
  },
});

export const toggleIngredientActive = mutation({
  args: {
    token: v.string(),
    id: v.id('ingredients'),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor']);
    await ctx.db.patch(args.id, { isActive: args.isActive });
    return { ok: true };
  },
});

export const listCompanionMenus = query({
  args: {
    token: v.string(),
    includeInactive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token);
    const menus = await ctx.db.query('companion_menus').collect();
    return menus
      .filter((m) => (args.includeInactive ? true : m.isActive))
      .sort((a, b) => a.menuName.localeCompare(b.menuName));
  },
});

export const createCompanionMenu = mutation({
  args: {
    token: v.string(),
    menuName: v.string(),
    category: v.union(
      v.literal('coffee'),
      v.literal('ice_coffee'),
      v.literal('milkbase'),
      v.literal('snack')
    ),
    estimatedCost: v.number(),
    sellingPrice: v.number(),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor']);
    if (!args.menuName.trim()) throw new Error('Nama menu wajib diisi.');
    if (args.estimatedCost <= 0) throw new Error('Estimasi HPP harus > 0.');
    if (args.sellingPrice <= args.estimatedCost) {
      throw new Error('Harga jual normal harus lebih besar dari estimasi HPP.');
    }
    const id = await ctx.db.insert('companion_menus', {
      menuName: args.menuName.trim(),
      category: args.category,
      estimatedCost: args.estimatedCost,
      sellingPrice: args.sellingPrice,
      isActive: true,
    });
    return { id };
  },
});

export const updateCompanionMenu = mutation({
  args: {
    token: v.string(),
    id: v.id('companion_menus'),
    menuName: v.string(),
    category: v.union(
      v.literal('coffee'),
      v.literal('ice_coffee'),
      v.literal('milkbase'),
      v.literal('snack')
    ),
    estimatedCost: v.number(),
    sellingPrice: v.number(),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor']);
    if (args.estimatedCost <= 0) throw new Error('Estimasi HPP harus > 0.');
    if (args.sellingPrice <= args.estimatedCost) {
      throw new Error('Harga jual normal harus lebih besar dari estimasi HPP.');
    }
    await ctx.db.patch(args.id, {
      menuName: args.menuName.trim(),
      category: args.category,
      estimatedCost: args.estimatedCost,
      sellingPrice: args.sellingPrice,
      isActive: args.isActive,
    });
    return { ok: true };
  },
});
