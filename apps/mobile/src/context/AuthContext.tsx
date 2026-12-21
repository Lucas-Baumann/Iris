import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api, setApiDemoMode, setApiToken, type ApiUser } from '@/lib/api';
import { DEMO_USER } from '@/lib/demo-data';

const TOKEN_KEY = 'iris_auth_token';
const DEMO_KEY = 'iris_demo_mode';
export const IS_DEMO_ONLY_BUILD = process.env.EXPO_PUBLIC_DEMO_ONLY === 'true';

interface SignUpResult {
  requiresVerification: boolean;
  email?: string;
  message?: string;
}

interface AuthContextValue {
  user: ApiUser | null;
  token: string | null;
  loading: boolean;
  isDemo: boolean;
  isDemoOnlyBuild: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<SignUpResult>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  resendVerificationCode: (email: string) => Promise<string>;
  enterDemoMode: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(IS_DEMO_ONLY_BUILD);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const res = await api.me();
    setUser(res.user);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function restore() {
      try {
        if (IS_DEMO_ONLY_BUILD) {
          setApiDemoMode(true);
          if (mounted) {
            setIsDemo(true);
            setUser(DEMO_USER);
            setToken('demo-token');
          }
          return;
        }

        const storedDemo = await SecureStore.getItemAsync(DEMO_KEY);
        if (storedDemo === 'true') {
          setApiDemoMode(true);
          if (mounted) {
            setIsDemo(true);
            setUser(DEMO_USER);
            setToken('demo-token');
          }
          return;
        }

        const storedToken = await SecureStore.getItemAsync(TOKEN_KEY);
        if (storedToken) {
          setApiDemoMode(false);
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

  const enterDemoMode = useCallback(async () => {
    setApiDemoMode(true);
    await SecureStore.setItemAsync(DEMO_KEY, 'true').catch(() => undefined);
    setIsDemo(true);
    setToken('demo-token');
    setUser(DEMO_USER);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setApiDemoMode(false);
    const res = await api.login(email, password);
    setApiToken(res.token);
    await SecureStore.deleteItemAsync(DEMO_KEY).catch(() => undefined);
    await SecureStore.setItemAsync(TOKEN_KEY, res.token);
    setIsDemo(false);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const signUp = useCallback(
    async (name: string, email: string, password: string): Promise<SignUpResult> => {
      setApiDemoMode(false);
      const res = await api.register(name, email, password);
      if ('requiresVerification' in res) {
        return {
          requiresVerification: true,
          email: res.email || email,
          message: res.message,
        };
      }
      setApiToken(res.token);
      await SecureStore.deleteItemAsync(DEMO_KEY).catch(() => undefined);
      await SecureStore.setItemAsync(TOKEN_KEY, res.token);
      setIsDemo(false);
      setToken(res.token);
      setUser(res.user);
      return { requiresVerification: false };
    },
    [],
  );

  const verifyEmailCode = useCallback(async (email: string, code: string) => {
    setApiDemoMode(false);
    const res = await api.verifyEmail(email, code);
    setApiToken(res.token);
    await SecureStore.deleteItemAsync(DEMO_KEY).catch(() => undefined);
    await SecureStore.setItemAsync(TOKEN_KEY, res.token);
    setIsDemo(false);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const resendVerificationCode = useCallback(async (email: string): Promise<string> => {
    const res = await api.resendVerification(email);
    return res.message || 'Novo código enviado para o seu e-mail.';
  }, []);

  const signOut = useCallback(async () => {
    if (IS_DEMO_ONLY_BUILD) return;
    setApiDemoMode(false);
    setApiToken(null);
    await SecureStore.deleteItemAsync(DEMO_KEY).catch(() => undefined);
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined);
    setIsDemo(false);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isDemo,
        isDemoOnlyBuild: IS_DEMO_ONLY_BUILD,
        signIn,
        signUp,
        verifyEmailCode,
        resendVerificationCode,
        enterDemoMode,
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
