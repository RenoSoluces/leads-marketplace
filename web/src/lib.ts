import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { demoClient } from './demo';

export const DEMO = !!import.meta.env.VITE_DEMO;
export const supabase: SupabaseClient = DEMO
  ? demoClient
  : createClient(import.meta.env.VITE_SUPABASE_URL ?? 'http://localhost:54321', import.meta.env.VITE_SUPABASE_ANON_KEY ?? 'anon');

export type OrgType = 'fournisseur' | 'acheteur' | 'operateur';
export type Org = { id: string; type: OrgType; raison_sociale: string; validee: boolean };

export const euro = (n: number | string | null | undefined) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(n ?? 0));
export const dateFr = (d: string | null) => (d ? new Date(d).toLocaleString('fr-FR') : '');

export const STATUTS: Record<string, string> = {
  recu: 'Reçu', controle: 'Contrôlé', en_vente: 'En vente', vendu: 'Vendu',
  en_litige: 'En litige', comptabilise: 'Comptabilisé', rejete: 'Rejeté',
};
