import { MutationCtx, QueryCtx } from '../_generated/server';
import { Doc } from '../_generated/dataModel';

export type UserRole = 'barista' | 'supervisor' | 'owner';

export async function requireSession(
  ctx: QueryCtx | MutationCtx,
  token: string,
  allowedRoles?: UserRole[]
): Promise<{ user: Doc<'users'>; session: Doc<'sessions'> }> {
  if (!token || token.trim().length === 0) {
    throw new Error('Sesi tidak valid. Silakan login kembali.');
  }
  const session = await ctx.db
    .query('sessions')
    .withIndex('by_token', (q) => q.eq('token', token))
    .first();

  if (!session || session.expiresAt < Date.now()) {
    throw new Error('Sesi telah berakhir. Silakan login kembali.');
  }

  const user = await ctx.db.get(session.userId);
  if (!user || !user.isActive) {
    throw new Error('Akun tidak ditemukan atau sudah dinonaktifkan.');
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new Error('Anda tidak memiliki izin untuk melakukan tindakan ini.');
  }

  return { user, session };
}

export function createSessionToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
