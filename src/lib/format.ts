export type StorageZone = 'chiller' | 'freezer' | 'dry_storage';
export type UserRole = 'barista' | 'supervisor' | 'owner';
export type WasteReasonCategory = 'storage' | 'preparation' | 'serving';

export const ZONE_LABELS: Record<StorageZone, string> = {
  chiller: 'Chiller',
  freezer: 'Freezer',
  dry_storage: 'Dry Storage',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  barista: 'Barista',
  supervisor: 'Supervisor',
  owner: 'Owner',
};

export const WASTE_CATEGORY_LABELS: Record<WasteReasonCategory, string> = {
  storage: 'Storage (Penyimpanan)',
  preparation: 'Preparation (Persiapan)',
  serving: 'Serving (Penyajian)',
};

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatQty(qty: number, unit: string): string {
  return `${formatNumber(qty)} ${unit}`;
}

export function getTodayWIB(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now); // YYYY-MM-DD
}

const BULAN_PENDEK = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const BULAN_PANJANG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function formatTanggalID(isoDate?: string | null, long = false): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const [y, m, d] = parts;
  const monthName = (long ? BULAN_PANJANG : BULAN_PENDEK)[m - 1] ?? '';
  return `${d} ${monthName} ${y}`;
}

export function formatHariTanggalSekarangWIB(): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

export function formatDateTimeID(timestamp: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(timestamp))
    .replace(':', '.');
}

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function getDaysLeft(targetIso: string, todayIso = getTodayWIB()): number {
  const [y1, m1, d1] = todayIso.split('-').map(Number);
  const [y2, m2, d2] = targetIso.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case 'barista':
      return '/barista/fefo';
    case 'supervisor':
      return '/supervisor/dashboard';
    case 'owner':
      return '/owner/dashboard';
  }
}

export async function hashPasswordSHA256(password: string): Promise<string> {
  const data = new TextEncoder().encode(`88fefo::${password}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
