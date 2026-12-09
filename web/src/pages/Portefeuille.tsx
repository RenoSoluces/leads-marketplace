import { useEffect, useState } from 'react';
import { supabase, euro, dateFr } from '../lib';
import { useSession } from '../session';

type M = { id: string; montant: number; type: string; reference: string | null; created_at: string };

export default function Portefeuille() {
  const { solde, org } = useSession();
  const [rows, setRows] = useState<M[]>([]);
  useEffect(() => { supabase.from('mouvements').select('*').order('created_at', { ascending: false }).limit(200).then(({ data }) => setRows((data ?? []) as M[])); }, []);
  return (<>
    <h2>Portefeuille</h2>
    <p className="big">{euro(solde)}</p>
    {org?.type === 'acheteur' && <p className="notice">Recharge : pour l'instant, contactez l'opérateur pour créditer votre compte (paiement par carte à venir).</p>}
    <table>
      <thead><tr><th>Date</th><th>Type</th><th>Montant</th></tr></thead>
      <tbody>{rows.map(m => <tr key={m.id}><td>{dateFr(m.created_at)}</td><td>{m.type}</td><td>{euro(m.montant)}</td></tr>)}
        {!rows.length && <tr><td colSpan={3} className="muted">Aucun mouvement.</td></tr>}</tbody>
    </table>
  </>);
}
