import { mutation } from './_generated/server';
import { addDaysISO, generatePromoCopy, getTodayWIB } from './lib/fefo';

async function hashPass(password: string): Promise<string> {
  const data = new TextEncoder().encode(`88fefo::${password}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const seedAll = mutation({
  args: {},
  handler: async (ctx) => {
    const existingUsers = await ctx.db.query('users').collect();
    if (existingUsers.length > 0) {
      return { skipped: true, message: 'Seed data sudah ada.' };
    }

    const today = getTodayWIB();
    const now = Date.now();
    const pinHash = await hashPass('1234');

    // 1. Akun demo (3 Role)
    const rinaId = await ctx.db.insert('users', {
      name: 'Rina Sarahwati',
      username: 'rina.barista',
      passwordHash: pinHash,
      role: 'barista',
      isActive: true,
      lastLoginAt: now - 3600_000 * 3,
    });
    const dimasId = await ctx.db.insert('users', {
      name: 'Dimas Pratama',
      username: 'dimas.barista',
      passwordHash: pinHash,
      role: 'barista',
      isActive: true,
      lastLoginAt: now - 3600_000 * 24,
    });
    const budiId = await ctx.db.insert('users', {
      name: 'Budi Prasetyo',
      username: 'budi.supervisor',
      passwordHash: pinHash,
      role: 'supervisor',
      isActive: true,
      lastLoginAt: now - 1800_000,
    });
    await ctx.db.insert('users', {
      name: 'Mas Dwi Budi',
      username: 'dwi.owner',
      passwordHash: pinHash,
      role: 'owner',
      isActive: true,
      lastLoginAt: now - 7200_000,
    });

    // 2. Master Bahan Baku nyata dari foto menu 88 Coffee (3 Zona)
    const susuId = await ctx.db.insert('ingredients', {
      name: 'Susu UHT Full Cream',
      codePrefix: 'SSU',
      category: 'minuman',
      storageZone: 'chiller',
      baseUnit: 'ml',
      purchaseUnitName: 'Karton',
      conversionQty: 1000,
      defaultPurchasePrice: 18000,
      unitCost: 18,
      reorderPoint: 5000,
      openShelfLifeDays: 4,
      isActive: true,
    });
    const gulaJawaId = await ctx.db.insert('ingredients', {
      name: 'Gula Jawa Cair (Banyu Kolam)',
      codePrefix: 'GJC',
      category: 'minuman',
      storageZone: 'chiller',
      baseUnit: 'ml',
      purchaseUnitName: 'Botol',
      conversionQty: 1000,
      defaultPurchasePrice: 35000,
      unitCost: 35,
      reorderPoint: 1500,
      openShelfLifeDays: 7,
      isActive: true,
    });
    const telurId = await ctx.db.insert('ingredients', {
      name: 'Telur Ayam',
      codePrefix: 'TLR',
      category: 'makanan',
      storageZone: 'chiller',
      baseUnit: 'butir',
      purchaseUnitName: 'Tray',
      conversionQty: 10,
      defaultPurchasePrice: 19000,
      unitCost: 1900,
      reorderPoint: 10,
      openShelfLifeDays: 14,
      isActive: true,
    });
    const kentangId = await ctx.db.insert('ingredients', {
      name: 'Kentang Goreng Beku',
      codePrefix: 'KTG',
      category: 'snack',
      storageZone: 'freezer',
      baseUnit: 'gram',
      purchaseUnitName: 'Pack',
      conversionQty: 1000,
      defaultPurchasePrice: 24000,
      unitCost: 24,
      reorderPoint: 1000,
      openShelfLifeDays: 14,
      isActive: true,
    });
    const nuggetId = await ctx.db.insert('ingredients', {
      name: 'Nugget Ayam',
      codePrefix: 'NGT',
      category: 'snack',
      storageZone: 'freezer',
      baseUnit: 'gram',
      purchaseUnitName: 'Pack',
      conversionQty: 500,
      defaultPurchasePrice: 22000,
      unitCost: 44,
      reorderPoint: 500,
      openShelfLifeDays: 14,
      isActive: true,
    });
    const sosisId = await ctx.db.insert('ingredients', {
      name: 'Sosis Ayam',
      codePrefix: 'SOS',
      category: 'snack',
      storageZone: 'freezer',
      baseUnit: 'gram',
      purchaseUnitName: 'Pack',
      conversionQty: 500,
      defaultPurchasePrice: 20000,
      unitCost: 40,
      reorderPoint: 500,
      openShelfLifeDays: 14,
      isActive: true,
    });
    const risolId = await ctx.db.insert('ingredients', {
      name: 'Risol Beku',
      codePrefix: 'RSL',
      category: 'snack',
      storageZone: 'freezer',
      baseUnit: 'pcs',
      purchaseUnitName: 'Pack',
      conversionQty: 10,
      defaultPurchasePrice: 25000,
      unitCost: 2500,
      reorderPoint: 10,
      openShelfLifeDays: 7,
      isActive: true,
    });
    const katsuId = await ctx.db.insert('ingredients', {
      name: 'Ayam Katsu / Pok Pok',
      codePrefix: 'KTS',
      category: 'makanan',
      storageZone: 'freezer',
      baseUnit: 'gram',
      purchaseUnitName: 'Pack',
      conversionQty: 500,
      defaultPurchasePrice: 32000,
      unitCost: 64,
      reorderPoint: 500,
      openShelfLifeDays: 7,
      isActive: true,
    });
    const kopiId = await ctx.db.insert('ingredients', {
      name: 'Biji Kopi House Blend',
      codePrefix: 'KPI',
      category: 'minuman',
      storageZone: 'dry_storage',
      baseUnit: 'gram',
      purchaseUnitName: 'Pack',
      conversionQty: 1000,
      defaultPurchasePrice: 140000,
      unitCost: 140,
      reorderPoint: 1000,
      openShelfLifeDays: 30,
      isActive: true,
    });
    const sirupVanillaId = await ctx.db.insert('ingredients', {
      name: 'Sirup Vanilla',
      codePrefix: 'SVL',
      category: 'minuman',
      storageZone: 'dry_storage',
      baseUnit: 'ml',
      purchaseUnitName: 'Botol',
      conversionQty: 750,
      defaultPurchasePrice: 60000,
      unitCost: 80,
      reorderPoint: 750,
      openShelfLifeDays: 45,
      isActive: true,
    });
    await ctx.db.insert('ingredients', {
      name: 'Sirup Hazelnut / Caramel / Butterscotch',
      codePrefix: 'SHZ',
      category: 'minuman',
      storageZone: 'dry_storage',
      baseUnit: 'ml',
      purchaseUnitName: 'Botol',
      conversionQty: 750,
      defaultPurchasePrice: 65000,
      unitCost: 86.67,
      reorderPoint: 500,
      openShelfLifeDays: 45,
      isActive: true,
    });
    const matchaId = await ctx.db.insert('ingredients', {
      name: 'Bubuk Matcha',
      codePrefix: 'MTC',
      category: 'minuman',
      storageZone: 'dry_storage',
      baseUnit: 'gram',
      purchaseUnitName: 'Pack',
      conversionQty: 500,
      defaultPurchasePrice: 65000,
      unitCost: 130,
      reorderPoint: 500,
      openShelfLifeDays: 30,
      isActive: true,
    });
    await ctx.db.insert('ingredients', {
      name: 'Bubuk Red Velvet / Taro / Thai Tea',
      codePrefix: 'RVD',
      category: 'minuman',
      storageZone: 'dry_storage',
      baseUnit: 'gram',
      purchaseUnitName: 'Pack',
      conversionQty: 500,
      defaultPurchasePrice: 55000,
      unitCost: 110,
      reorderPoint: 500,
      openShelfLifeDays: 30,
      isActive: true,
    });
    const mieId = await ctx.db.insert('ingredients', {
      name: 'Mie Instan (Rebus/Goreng)',
      codePrefix: 'MIE',
      category: 'makanan',
      storageZone: 'dry_storage',
      baseUnit: 'pcs',
      purchaseUnitName: 'Dus',
      conversionQty: 40,
      defaultPurchasePrice: 120000,
      unitCost: 3000,
      reorderPoint: 20,
      openShelfLifeDays: 90,
      isActive: true,
    });

    // 3. Menu Pendamping (harga asli foto menu 88 Coffee)
    const menuBanyuId = await ctx.db.insert('companion_menus', {
      menuName: 'Banyu Kolam (Hot/Ice)',
      category: 'coffee',
      estimatedCost: 3500,
      sellingPrice: 8000,
      isActive: true,
    });
    await ctx.db.insert('companion_menus', {
      menuName: 'Americano (Hot/Ice)',
      category: 'coffee',
      estimatedCost: 3000,
      sellingPrice: 8000,
      isActive: true,
    });
    const menuPalmSugarId = await ctx.db.insert('companion_menus', {
      menuName: 'Ice Coffee Palm Sugar (Normal)',
      category: 'ice_coffee',
      estimatedCost: 6500,
      sellingPrice: 16000,
      isActive: true,
    });
    await ctx.db.insert('companion_menus', {
      menuName: 'Coffee Latte (Normal)',
      category: 'ice_coffee',
      estimatedCost: 6500,
      sellingPrice: 16000,
      isActive: true,
    });
    await ctx.db.insert('companion_menus', {
      menuName: 'Milkbase Matcha (Normal)',
      category: 'milkbase',
      estimatedCost: 7000,
      sellingPrice: 16000,
      isActive: true,
    });
    await ctx.db.insert('companion_menus', {
      menuName: 'Kentang Goreng',
      category: 'snack',
      estimatedCost: 4000,
      sellingPrice: 10000,
      isActive: true,
    });

    // 4. Batches FEFO realistis
    const susuKritisId = await ctx.db.insert('batches', {
      ingredientId: susuId,
      batchCode: 'SSU-H2-B1',
      initialQty: 4000,
      availableQty: 3000,
      reservedWasteQty: 200,
      purchasePriceUsed: 18000,
      unitCost: 18,
      packageExpiryDate: addDaysISO(today, 20),
      openedAt: addDaysISO(today, -2),
      effectiveExpiryDate: addDaysISO(today, 2),
      isOpened: true,
      status: 'active',
      submittedBy: rinaId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 6,
    });
    await ctx.db.insert('batches', {
      ingredientId: susuId,
      batchCode: 'SSU-20D-B2',
      initialQty: 6000,
      availableQty: 6000,
      reservedWasteQty: 0,
      purchasePriceUsed: 18000,
      unitCost: 18,
      packageExpiryDate: addDaysISO(today, 20),
      effectiveExpiryDate: addDaysISO(today, 20),
      isOpened: false,
      status: 'active',
      submittedBy: rinaId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 2,
    });
    const gulaExpiredId = await ctx.db.insert('batches', {
      ingredientId: gulaJawaId,
      batchCode: 'GJC-EXP-B1',
      initialQty: 1000,
      availableQty: 300,
      reservedWasteQty: 0,
      purchasePriceUsed: 35000,
      unitCost: 35,
      packageExpiryDate: addDaysISO(today, -2),
      openedAt: addDaysISO(today, -9),
      effectiveExpiryDate: addDaysISO(today, -2),
      isOpened: true,
      status: 'expired',
      submittedBy: dimasId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 14,
    });
    const kentangKritisId = await ctx.db.insert('batches', {
      ingredientId: kentangId,
      batchCode: 'KTG-H5-B1',
      initialQty: 2000,
      availableQty: 1500,
      reservedWasteQty: 0,
      purchasePriceUsed: 24000,
      unitCost: 24,
      packageExpiryDate: addDaysISO(today, 5),
      effectiveExpiryDate: addDaysISO(today, 5),
      isOpened: false,
      status: 'active',
      submittedBy: rinaId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 10,
    });
    await ctx.db.insert('batches', {
      ingredientId: sirupVanillaId,
      batchCode: 'SVL-90D-B1',
      initialQty: 750,
      availableQty: 600,
      reservedWasteQty: 0,
      purchasePriceUsed: 60000,
      unitCost: 80,
      packageExpiryDate: addDaysISO(today, 90),
      effectiveExpiryDate: addDaysISO(today, 90),
      isOpened: false,
      status: 'active',
      submittedBy: dimasId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 12,
    });
    await ctx.db.insert('batches', {
      ingredientId: kopiId,
      batchCode: 'KPI-60D-B1',
      initialQty: 2000,
      availableQty: 1800,
      reservedWasteQty: 0,
      purchasePriceUsed: 140000,
      unitCost: 140,
      packageExpiryDate: addDaysISO(today, 60),
      effectiveExpiryDate: addDaysISO(today, 60),
      isOpened: false,
      status: 'active',
      submittedBy: budiId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 8,
    });
    await ctx.db.insert('batches', {
      ingredientId: nuggetId,
      batchCode: 'NGT-30D-B1',
      initialQty: 1500,
      availableQty: 1500,
      reservedWasteQty: 0,
      purchasePriceUsed: 22000,
      unitCost: 44,
      packageExpiryDate: addDaysISO(today, 30),
      effectiveExpiryDate: addDaysISO(today, 30),
      isOpened: false,
      status: 'active',
      submittedBy: rinaId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 5,
    });
    await ctx.db.insert('batches', {
      ingredientId: sosisId,
      batchCode: 'SOS-25D-B1',
      initialQty: 1000,
      availableQty: 1000,
      reservedWasteQty: 0,
      purchasePriceUsed: 20000,
      unitCost: 40,
      packageExpiryDate: addDaysISO(today, 25),
      effectiveExpiryDate: addDaysISO(today, 25),
      isOpened: false,
      status: 'active',
      submittedBy: rinaId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 5,
    });
    await ctx.db.insert('batches', {
      ingredientId: risolId,
      batchCode: 'RSL-18D-B1',
      initialQty: 20,
      availableQty: 20,
      reservedWasteQty: 0,
      purchasePriceUsed: 25000,
      unitCost: 2500,
      packageExpiryDate: addDaysISO(today, 18),
      effectiveExpiryDate: addDaysISO(today, 18),
      isOpened: false,
      status: 'active',
      submittedBy: dimasId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 4,
    });
    await ctx.db.insert('batches', {
      ingredientId: katsuId,
      batchCode: 'KTS-22D-B1',
      initialQty: 1000,
      availableQty: 1000,
      reservedWasteQty: 0,
      purchasePriceUsed: 32000,
      unitCost: 64,
      packageExpiryDate: addDaysISO(today, 22),
      effectiveExpiryDate: addDaysISO(today, 22),
      isOpened: false,
      status: 'active',
      submittedBy: budiId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 3,
    });
    await ctx.db.insert('batches', {
      ingredientId: telurId,
      batchCode: 'TLR-10D-B1',
      initialQty: 20,
      availableQty: 16,
      reservedWasteQty: 0,
      purchasePriceUsed: 19000,
      unitCost: 1900,
      packageExpiryDate: addDaysISO(today, 10),
      effectiveExpiryDate: addDaysISO(today, 10),
      isOpened: false,
      status: 'active',
      submittedBy: rinaId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 2,
    });
    await ctx.db.insert('batches', {
      ingredientId: matchaId,
      batchCode: 'MTC-45D-B1',
      initialQty: 1000,
      availableQty: 900,
      reservedWasteQty: 0,
      purchasePriceUsed: 65000,
      unitCost: 130,
      packageExpiryDate: addDaysISO(today, 45),
      effectiveExpiryDate: addDaysISO(today, 45),
      isOpened: false,
      status: 'active',
      submittedBy: budiId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 7,
    });
    await ctx.db.insert('batches', {
      ingredientId: mieId,
      batchCode: 'MIE-120D-B1',
      initialQty: 40,
      availableQty: 32,
      reservedWasteQty: 0,
      purchasePriceUsed: 120000,
      unitCost: 3000,
      packageExpiryDate: addDaysISO(today, 120),
      effectiveExpiryDate: addDaysISO(today, 120),
      isOpened: false,
      status: 'active',
      submittedBy: budiId,
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 11,
    });

    // Draf menunggu verifikasi Supervisor (multi-tanggal dalam 1 incomingGroupId)
    await ctx.db.insert('batches', {
      ingredientId: kentangId,
      incomingGroupId: 'INC-DEMO-001',
      batchCode: 'KTG-NEW-B2',
      initialQty: 1000,
      availableQty: 1000,
      reservedWasteQty: 0,
      purchasePriceUsed: 25000,
      unitCost: 25,
      packageExpiryDate: addDaysISO(today, 40),
      effectiveExpiryDate: addDaysISO(today, 40),
      isOpened: false,
      status: 'pending',
      submittedBy: rinaId,
      createdAt: now - 1800_000,
    });
    await ctx.db.insert('batches', {
      ingredientId: kentangId,
      incomingGroupId: 'INC-DEMO-001',
      batchCode: 'KTG-NEW-B3',
      initialQty: 1000,
      availableQty: 1000,
      reservedWasteQty: 0,
      purchasePriceUsed: 25000,
      unitCost: 25,
      packageExpiryDate: addDaysISO(today, 55),
      effectiveExpiryDate: addDaysISO(today, 55),
      isOpened: false,
      status: 'pending',
      submittedBy: rinaId,
      createdAt: now - 1800_000,
    });

    // 5. Promo Kritis realistis dari foto menu
    await ctx.db.insert('promo_bundles', {
      title: 'Ice Coffee Palm Sugar + Kentang Goreng',
      criticalBatchId: kentangKritisId,
      ingredientId: kentangId,
      criticalQtyPerPack: 150,
      companionMenuId: menuPalmSugarId,
      normalPrice: 26000,
      minSafePrice: 10100,
      promoPrice: 20000,
      promoCopyText: generatePromoCopy({
        title: 'Ice Coffee Palm Sugar + Kentang Goreng',
        normalPrice: 26000,
        promoPrice: 20000,
        expiresInDays: 5,
      }),
      soldCount: 3,
      savedValueTotal: 10800,
      status: 'active',
      createdBy: budiId,
      createdAt: now - 86400_000 * 2,
    });
    await ctx.db.insert('promo_bundles', {
      title: 'Banyu Kolam + Kentang Goreng',
      criticalBatchId: kentangKritisId,
      ingredientId: kentangId,
      criticalQtyPerPack: 150,
      companionMenuId: menuBanyuId,
      normalPrice: 18000,
      minSafePrice: 7100,
      promoPrice: 15000,
      promoCopyText: generatePromoCopy({
        title: 'Banyu Kolam + Kentang Goreng',
        normalPrice: 18000,
        promoPrice: 15000,
        expiresInDays: 5,
      }),
      soldCount: 2,
      savedValueTotal: 7200,
      status: 'closed',
      createdBy: budiId,
      createdAt: now - 86400_000 * 5,
    });

    // 6. Waste Logs (pending, approved, rejected)
    await ctx.db.insert('waste_logs', {
      batchId: susuKritisId,
      ingredientId: susuId,
      qty: 200,
      lossValue: 3600,
      reasonCategory: 'serving',
      notes: 'Tumpah saat steaming latte jam ramai',
      reportedBy: rinaId,
      status: 'pending',
      createdAt: now - 3600_000 * 2,
    });
    await ctx.db.insert('waste_logs', {
      batchId: kentangKritisId,
      ingredientId: kentangId,
      qty: 150,
      lossValue: 3600,
      reasonCategory: 'preparation',
      notes: 'Terlalu matang saat penggorengan',
      reportedBy: rinaId,
      status: 'approved',
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 1,
      verifiedAt: now - 86400_000 * 1 + 1800_000,
    });
    await ctx.db.insert('waste_logs', {
      batchId: gulaExpiredId,
      ingredientId: gulaJawaId,
      qty: 100,
      lossValue: 3500,
      reasonCategory: 'storage',
      notes: 'Tumpah sedikit — sudah dibersihkan',
      reportedBy: dimasId,
      status: 'rejected',
      rejectionReason: 'Salah input batch, fisik botol masih tersegel.',
      verifiedBy: budiId,
      createdAt: now - 86400_000 * 3,
      verifiedAt: now - 86400_000 * 3 + 3600_000,
    });

    // 7. Stock movements untuk grafik tren 7 hari terakhir
    const sampleMovements = [
      { batchId: susuKritisId, ingredientId: susuId, type: 'out_regular' as const, qty: -500, cost: 18, daysAgo: 1, notes: 'Pemakaian shift pagi' },
      { batchId: kentangKritisId, ingredientId: kentangId, type: 'out_promo' as const, qty: -300, cost: 24, daysAgo: 1, notes: 'Promo terjual 2 paket' },
      { batchId: kentangKritisId, ingredientId: kentangId, type: 'waste' as const, qty: -150, cost: 24, daysAgo: 1, notes: 'Waste disetujui (preparation)' },
      { batchId: kentangKritisId, ingredientId: kentangId, type: 'out_promo' as const, qty: -150, cost: 24, daysAgo: 2, notes: 'Promo terjual 1 paket' },
      { batchId: susuKritisId, ingredientId: susuId, type: 'out_regular' as const, qty: -300, cost: 18, daysAgo: 3, notes: 'Pemakaian reguler' },
      { batchId: kentangKritisId, ingredientId: kentangId, type: 'out_promo' as const, qty: -300, cost: 24, daysAgo: 4, notes: 'Promo Banyu Kolam terjual' },
    ];
    for (const sm of sampleMovements) {
      await ctx.db.insert('stock_movements', {
        batchId: sm.batchId,
        ingredientId: sm.ingredientId,
        type: sm.type,
        qty: sm.qty,
        unitCostSnapshot: sm.cost,
        actorId: rinaId,
        notes: sm.notes,
        createdAt: now - 86400_000 * sm.daysAgo,
      });
    }

    return { skipped: false, message: 'Seed data 88-FEFO berhasil dibuat!' };
  },
});
