import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api, setApiToken, type ApiUser } from '@/lib/api';

const TOKEN_KEY = 'iris_auth_token';

interface SignUpResult {
  requiresVerification: boolean;
  email?: string;
  message?: string;
}

interface AuthContextValue {
  user: ApiUser | null;
  token: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<SignUpResult>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  resendVerificationCode: (email: string) => Promise<string>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const res = await api.me();
    setUser(res.user);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function restore() {
      try {
        const storedToken = await SecureStore.getItemAsync(TOKEN_KEY);
        if (storedToken) {
          setApiToken(storedToken);
          const res = await api.me();
          if (mounted) {
            setToken(storedToken);
            setUser(res.user);
          }
        }
      } catch {
        setApiToken(null);
        await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void restore();
    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    setApiToken(res.token);
    await SecureStore.setItemAsync(TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const signUp = useCallback(
    async (name: string, email: string, password: string): Promise<SignUpResult> => {
      const res = await api.register(name, email, password);
      if ('requiresVerification' in res) {
        return {
          requiresVerification: true,
          email: res.email || email,
          message: res.message,
        };
      }
      setApiToken(res.token);
      await SecureStore.setItemAsync(TOKEN_KEY, res.token);
      setToken(res.token);
      setUser(res.user);
      return { requiresVerification: false };
    },
    [],
  );

  const verifyEmailCode = useCallback(async (email: string, code: string) => {
    const res = await api.verifyEmail(email, code);
    setApiToken(res.token);
    await SecureStore.setItemAsync(TOKEN_KEY, res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const resendVerificationCode = useCallback(async (email: string): Promise<string> => {
    const res = await api.resendVerification(email);
    return res.message || 'Novo código enviado para o seu e-mail.';
  }, []);

  const signOut = useCallback(async () => {
    setApiToken(null);
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        signIn,
        signUp,
        verifyEmailCode,
        resendVerificationCode,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
