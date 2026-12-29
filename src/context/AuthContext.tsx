import React, { createContext, useContext, useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../lib/convexApi';
import { hashPasswordSHA256, type UserRole } from '../lib/format';

export interface AuthUser {
  _id: string;
  name: string;
  username: string;
  role: UserRole;
  lastLoginAt?: number;
}

interface AuthContextValue {
  token: string;
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const TOKEN_STORAGE_KEY = '88fefo_session_token';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string>(() => localStorage.getItem(TOKEN_STORAGE_KEY) ?? '');
  const loginMutation = useMutation(api.auth.login);
  const logoutMutation = useMutation(api.auth.logout);
  const currentUser = useQuery(api.auth.getCurrentUser, token ? { token } : 'skip');

  const loading = Boolean(token) && currentUser === undefined;

  useEffect(() => {
    if (token && currentUser === null) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken('');
    }
  }, [token, currentUser]);

  const login = async (username: string, password: string): Promise<AuthUser> => {
    const passwordHash = await hashPasswordSHA256(password);
    const result = await loginMutation({ username, passwordHash });
    localStorage.setItem(TOKEN_STORAGE_KEY, result.token);
    setToken(result.token);
    return result.user as AuthUser;
  };

  const logout = async () => {
    const oldToken = token;
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    if (oldToken) {
      try {
        await logoutMutation({ token: oldToken });
      } catch {
        // Abaikan error saat logout jika sesi sudah kedaluwarsa
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user: (currentUser as AuthUser | null) ?? null,
        loading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>.');
  return ctx;
}
