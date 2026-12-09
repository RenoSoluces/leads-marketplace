import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, Org } from './lib';

type Ctx = { session: Session | null; org: Org | null; solde: number; loading: boolean; refresh: () => Promise<void> };
const C = createContext<Ctx>({ session: null, org: null, solde: 0, loading: true, refresh: async () => {} });
export const useSession = () => useContext(C);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [org, setOrg] = useState<Org | null>(null);
  const [solde, setSolde] = useState(0);
  const [loading, setLoading] = useState(true);

  async function load(s: Session | null) {
    if (!s) { setOrg(null); setSolde(0); setLoading(false); return; }
    const { data: u } = await supabase.from('utilisateurs').select('organisation_id').eq('id', s.user.id).maybeSingle();
    if (u) {
      const { data: o } = await supabase.from('organisations').select('*').eq('id', u.organisation_id).single();
      const { data: p } = await supabase.from('portefeuilles').select('solde').eq('organisation_id', u.organisation_id).maybeSingle();
      setOrg(o as Org); setSolde(Number(p?.solde ?? 0));
    } else setOrg(null);
    setLoading(false);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); load(data.session); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); load(s); });
    return () => sub.subscription.unsubscribe();
  }, []);

  return <C.Provider value={{ session, org, solde, loading, refresh: () => load(session) }}>{children}</C.Provider>;
}
