export type StorageZone = 'chiller' | 'freezer' | 'dry_storage';
export type BatchHealth = 'safe' | 'critical' | 'expired';

export function getTodayWIB(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function minISODate(a: string, b: string): string {
  return a <= b ? a : b;
}

export function calcEffectiveExpiry(
  packageExpiryDate: string,
  openedAt: string | undefined,
  openShelfLifeDays: number
): string {
  if (!openedAt) return packageExpiryDate;
  const afterOpen = addDaysISO(openedAt, Math.max(0, openShelfLifeDays));
  return minISODate(packageExpiryDate, afterOpen);
}

export function getDaysLeft(targetIso: string, todayIso = getTodayWIB()): number {
  const [y1, m1, d1] = todayIso.split('-').map(Number);
  const [y2, m2, d2] = targetIso.split('-').map(Number);
  return Math.floor((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function getBatchHealth(
  effectiveExpiryDate: string,
  storageZone: StorageZone,
  todayIso = getTodayWIB()
): { health: BatchHealth; daysLeft: number } {
  const daysLeft = getDaysLeft(effectiveExpiryDate, todayIso);
  if (daysLeft < 0) return { health: 'expired', daysLeft };
  const threshold = storageZone === 'chiller' ? 3 : 7;
  if (daysLeft <= threshold) return { health: 'critical', daysLeft };
  return { health: 'safe', daysLeft };
}

export function generateBatchCode(prefix: string, isoDate: string, sequence: number): string {
  const parts = isoDate.split('-');
  const ddmm = `${parts[2] ?? '01'}${parts[1] ?? '01'}`;
  return `${prefix.toUpperCase()}-${ddmm}-B${sequence}`;
}

export function generatePromoCopy(params: {
  title: string;
  normalPrice: number;
  promoPrice: number;
  expiresInDays: number;
}): string {
  const saving = Math.max(0, params.normalPrice - params.promoPrice);
  const fmt = (n: number) => `Rp${Math.round(n).toLocaleString('id-ID')}`;
  return [
    `PROMO SPESIAL 88 COFFEE KOTA LAMA BANYUMAS`,
    ``,
    `${params.title}`,
    `Harga Normal: ${fmt(params.normalPrice)}`,
    `Harga Promo: ${fmt(params.promoPrice)} (Hemat ${fmt(saving)}!)`,
    ``,
    `Stok terbatas! Berlaku ${params.expiresInDays <= 0 ? 'hari ini saja' : `${params.expiresInDays} hari ke depan`} selama persediaan masih ada.`,
    `Yuk mampir ke Jl. Mruyung, Sudagaran, Kec. Banyumas — Good Coffee, Good Time!`,
  ].join('\n');
}
