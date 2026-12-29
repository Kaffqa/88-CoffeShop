import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { createSessionToken, requireSession } from './lib/auth';

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export const login = mutation({
  args: {
    username: v.string(),
    passwordHash: v.string(),
  },
  handler: async (ctx, args) => {
    const cleanUsername = args.username.trim().toLowerCase();
    const user = await ctx.db
      .query('users')
      .withIndex('by_username', (q) => q.eq('username', cleanUsername))
      .first();

    if (!user) {
      throw new Error('Username atau kata sandi salah.');
    }
    if (!user.isActive) {
      throw new Error('Akun ini sedang dinonaktifkan. Hubungi Supervisor.');
    }
    if (user.passwordHash !== args.passwordHash) {
      throw new Error('Username atau kata sandi salah.');
    }

    const now = Date.now();
    await ctx.db.patch(user._id, { lastLoginAt: now });

    const token = createSessionToken();
    await ctx.db.insert('sessions', {
      userId: user._id,
      token,
      role: user.role,
      expiresAt: now + SESSION_DURATION_MS,
      createdAt: now,
    });

    return {
      token,
      user: {
        _id: user._id,
        name: user.name,
        username: user.username,
        role: user.role,
      },
    };
  },
});

export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query('sessions')
      .withIndex('by_token', (q) => q.eq('token', args.token))
      .first();
    if (session) {
      await ctx.db.delete(session._id);
    }
    return { ok: true };
  },
});

export const getCurrentUser = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!args.token) return null;
    const session = await ctx.db
      .query('sessions')
      .withIndex('by_token', (q) => q.eq('token', args.token))
      .first();
    if (!session || session.expiresAt < Date.now()) return null;
    const user = await ctx.db.get(session.userId);
    if (!user || !user.isActive) return null;
    return {
      _id: user._id,
      name: user.name,
      username: user.username,
      role: user.role,
      lastLoginAt: user.lastLoginAt,
    };
  },
});

export const listBaristaAccounts = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor']);
    const users = await ctx.db
      .query('users')
      .withIndex('by_role', (q) => q.eq('role', 'barista'))
      .collect();
    return users
      .map((u) => ({
        _id: u._id,
        name: u.name,
        username: u.username,
        role: u.role,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  },
});

export const createBarista = mutation({
  args: {
    token: v.string(),
    name: v.string(),
    username: v.string(),
    passwordHash: v.string(),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor']);
    const cleanName = args.name.trim();
    const cleanUsername = args.username.trim().toLowerCase();
    if (cleanName.length < 2) throw new Error('Nama staf minimal 2 karakter.');
    if (cleanUsername.length < 3) throw new Error('Username minimal 3 karakter.');

    const existing = await ctx.db
      .query('users')
      .withIndex('by_username', (q) => q.eq('username', cleanUsername))
      .first();
    if (existing) throw new Error('Username sudah digunakan.');

    const id = await ctx.db.insert('users', {
      name: cleanName,
      username: cleanUsername,
      passwordHash: args.passwordHash,
      role: 'barista',
      isActive: true,
    });
    return { id };
  },
});

export const toggleAccountActive = mutation({
  args: {
    token: v.string(),
    userId: v.id('users'),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor']);
    const target = await ctx.db.get(args.userId);
    if (!target || target.role !== 'barista') {
      throw new Error('Hanya akun Barista yang dapat diubah statusnya.');
    }
    await ctx.db.patch(args.userId, { isActive: args.isActive });
    if (!args.isActive) {
      const sessions = await ctx.db
        .query('sessions')
        .withIndex('by_user', (q) => q.eq('userId', args.userId))
        .collect();
      for (const s of sessions) {
        await ctx.db.delete(s._id);
      }
    }
    return { ok: true };
  },
});

export const resetPassword = mutation({
  args: {
    token: v.string(),
    userId: v.id('users'),
    newPasswordHash: v.string(),
  },
  handler: async (ctx, args) => {
    await requireSession(ctx, args.token, ['supervisor']);
    const target = await ctx.db.get(args.userId);
    if (!target || target.role !== 'barista') {
      throw new Error('Hanya akun Barista yang dapat direset sandinya.');
    }
    await ctx.db.patch(args.userId, { passwordHash: args.newPasswordHash });
    return { ok: true };
  },
});
