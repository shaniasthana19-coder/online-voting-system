import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { useAuth } from 'zitejs/auth';
import { me, MeOutputType } from 'zitejs/api';

type Session = {
  loading: boolean;
  signedIn: boolean;
  data: MeOutputType | null;
  refresh: () => Promise<void>;
};

const Ctx = createContext<Session>({ loading: true, signedIn: false, data: null, refresh: async () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const [data, setData] = useState<MeOutputType | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) { setData(null); setLoading(false); return; }
    try { setData(await me({})); } catch { setData(null); } finally { setLoading(false); }
  }, [user]);

  useEffect(() => { if (!isLoading) refresh(); }, [isLoading, refresh]);

  return (
    <Ctx.Provider value={{ loading: isLoading || loading, signedIn: !!user, data, refresh }}>
      {children}
    </Ctx.Provider>
  );
}

export const useSession = () => useContext(Ctx);

export function errMsg(e: unknown) {
  const x = e as { userFacingMessage?: string; message?: string };
  return x?.userFacingMessage || x?.message || 'Something went wrong. Please try again.';
}
