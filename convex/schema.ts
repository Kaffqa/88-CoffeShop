import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  users: defineTable({
    name: v.string(),
    username: v.string(),
    passwordHash: v.string(),
    role: v.union(v.literal('barista'), v.literal('supervisor'), v.literal('owner')),
    isActive: v.boolean(),
    lastLoginAt: v.optional(v.number()),
  })
    .index('by_username', ['username'])
    .index('by_role', ['role']),

  sessions: defineTable({
    userId: v.id('users'),
    token: v.string(),
    role: v.union(v.literal('barista'), v.literal('supervisor'), v.literal('owner')),
    expiresAt: v.number(),
    createdAt: v.number(),
  })
    .index('by_token', ['token'])
    .index('by_user', ['userId']),

  ingredients: defineTable({
    name: v.string(),
    codePrefix: v.string(),
    category: v.union(v.literal('minuman'), v.literal('snack'), v.literal('makanan')),
    storageZone: v.union(v.literal('dry_storage'), v.literal('chiller'), v.literal('freezer')),
    baseUnit: v.union(v.literal('ml'), v.literal('gram'), v.literal('butir'), v.literal('pcs')),
    purchaseUnitName: v.string(),
    conversionQty: v.number(),
    defaultPurchasePrice: v.number(),
    unitCost: v.number(),
    reorderPoint: v.number(),
    openShelfLifeDays: v.number(),
    isActive: v.boolean(),
  })
    .index('by_zone', ['storageZone'])
    .index('by_active', ['isActive']),

  companion_menus: defineTable({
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
  }).index('by_active', ['isActive']),

  batches: defineTable({
    ingredientId: v.id('ingredients'),
    incomingGroupId: v.optional(v.string()),
    parentBatchId: v.optional(v.id('batches')),
    batchCode: v.string(),
    initialQty: v.number(),
    availableQty: v.number(),
    reservedWasteQty: v.number(),
    purchasePriceUsed: v.number(),
    unitCost: v.number(),
    packageExpiryDate: v.string(),
    openedAt: v.optional(v.string()),
    effectiveExpiryDate: v.string(),
    isOpened: v.boolean(),
    status: v.union(
      v.literal('pending'),
      v.literal('active'),
      v.literal('expired'),
      v.literal('depleted'),
      v.literal('rejected')
    ),
    submittedBy: v.id('users'),
    verifiedBy: v.optional(v.id('users')),
    rejectionReason: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index('by_ingredient', ['ingredientId'])
    .index('by_status', ['status'])
    .index('by_status_expiry', ['status', 'effectiveExpiryDate'])
    .index('by_incomingGroup', ['incomingGroupId']),

  stock_movements: defineTable({
    batchId: v.id('batches'),
    ingredientId: v.id('ingredients'),
    type: v.union(
      v.literal('in'),
      v.literal('out_regular'),
      v.literal('out_promo'),
      v.literal('waste'),
      v.literal('opname_adjustment'),
      v.literal('split_out'),
      v.literal('split_in'),
      v.literal('undo')
    ),
    qty: v.number(),
    unitCostSnapshot: v.number(),
    actorId: v.id('users'),
    notes: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index('by_batch', ['batchId'])
    .index('by_ingredient', ['ingredientId'])
    .index('by_createdAt', ['createdAt'])
    .index('by_type', ['type']),

  promo_bundles: defineTable({
    title: v.string(),
    criticalBatchId: v.id('batches'),
    ingredientId: v.id('ingredients'),
    criticalQtyPerPack: v.number(),
    companionMenuId: v.id('companion_menus'),
    normalPrice: v.number(),
    minSafePrice: v.number(),
    promoPrice: v.number(),
    promoCopyText: v.string(),
    soldCount: v.number(),
    savedValueTotal: v.number(),
    status: v.union(v.literal('active'), v.literal('closed')),
    createdBy: v.id('users'),
    createdAt: v.number(),
  })
    .index('by_status', ['status'])
    .index('by_ingredient', ['ingredientId']),

  waste_logs: defineTable({
    batchId: v.id('batches'),
    ingredientId: v.id('ingredients'),
    qty: v.number(),
    lossValue: v.number(),
    reasonCategory: v.union(v.literal('storage'), v.literal('preparation'), v.literal('serving')),
    notes: v.optional(v.string()),
    reportedBy: v.id('users'),
    status: v.union(v.literal('pending'), v.literal('approved'), v.literal('rejected')),
    rejectionReason: v.optional(v.string()),
    verifiedBy: v.optional(v.id('users')),
    createdAt: v.number(),
    verifiedAt: v.optional(v.number()),
  })
    .index('by_status', ['status'])
    .index('by_batch', ['batchId'])
    .index('by_reportedBy', ['reportedBy']),

  stock_opnames: defineTable({
    ingredientId: v.id('ingredients'),
    adjustedBatchId: v.optional(v.id('batches')),
    systemQty: v.number(),
    physicalQty: v.number(),
    differenceQty: v.number(),
    differenceValue: v.number(),
    notes: v.string(),
    newBatchExpiryDate: v.optional(v.string()),
    status: v.union(v.literal('draft'), v.literal('confirmed')),
    checkedBy: v.id('users'),
    createdAt: v.number(),
    confirmedAt: v.optional(v.number()),
  })
    .index('by_status', ['status'])
    .index('by_ingredient', ['ingredientId']),
});
