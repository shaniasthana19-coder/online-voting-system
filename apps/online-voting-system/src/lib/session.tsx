import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { me, MeOutputType, logout as apiLogout, getToken, setToken } from './api';

type Session = {
  loading: boolean;
  signedIn: boolean;
  data: MeOutputType | null;
  refresh: () => Promise<void>;
  signIn: (token: string) => Promise<MeOutputType | null>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<Session>({
  loading: true, signedIn: false, data: null,
  refresh: async () => {}, signIn: async () => null, signOut: async () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<MeOutputType | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!getToken()) { setData(null); setLoading(false); return null; }
    try {
      const r = await me({});
      if (!r.signedIn) setToken(null);
      setData(r.signedIn ? r : null);
      return r.signedIn ? r : null;
    } catch { setData(null); return null; } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const refresh = useCallback(async () => { await load(); }, [load]);
  const signIn = useCallback(async (token: string) => { setToken(token); return load(); }, [load]);
  const signOut = useCallback(async () => {
    try { await apiLogout({}); } catch { /* ignore */ }
    setToken(null); setData(null);
    window.location.href = '/';
  }, []);

  return (
    <Ctx.Provider value={{ loading, signedIn: !!data, data, refresh, signIn, signOut }}>
      {children}
    </Ctx.Provider>
  );
}

export const useSession = () => useContext(Ctx);

export function errMsg(e: unknown) {
  const x = e as { userFacingMessage?: string; message?: string };
  return x?.userFacingMessage || x?.message || 'Something went wrong. Please try again.';
}
