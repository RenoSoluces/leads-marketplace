import { useEffect, useState } from 'react';
import { supabase, euro, dateFr } from '../lib';

type Org = { id: string; type: string; raison_sociale: string; siret: string | null; validee: boolean };
type Lit = { id: string; motif: string; created_at: string; ventes: { prix: number; acheteur_id: string; leads: { telephone: string; metier: string } } };

export default function Operateur() {
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [lits, setLits] = useState<Lit[]>([]);
  const [montant, setMontant] = useState<Record<string, string>>({});
  const load = async () => {
    const { data: o } = await supabase.from('organisations').select('*').neq('type', 'operateur').order('created_at', { ascending: false });
    setOrgs((o ?? []) as Org[]);
    const { data: l } = await supabase.from('litiges').select('id,motif,created_at,ventes(prix,acheteur_id,leads(telephone,metier))').eq('statut', 'ouvert');
    setLits((l ?? []) as unknown as Lit[]);
  };
  useEffect(() => { load(); }, []);

  const act = async (fn: string, args: object) => { const { error } = await supabase.rpc(fn, args); if (error) alert(error.message); load(); };

  return (<>
    <h2>Litiges ouverts</h2>
    <table>
      <thead><tr><th>Date</th><th>Lead</th><th>Prix</th><th>Motif</th><th /></tr></thead>
      <tbody>{lits.map(l => (
        <tr key={l.id}><td>{dateFr(l.created_at)}</td><td>{l.ventes.leads.metier} · {l.ventes.leads.telephone}</td><td>{euro(l.ventes.prix)}</td><td>{l.motif}</td>
          <td className="actions"><button onClick={() => act('trancher_litige', { p_litige: l.id, p_accepte: true })}>Rembourser</button>
            <button className="ghost" onClick={() => act('trancher_litige', { p_litige: l.id, p_accepte: false })}>Rejeter</button></td></tr>))}
        {!lits.length && <tr><td colSpan={5} className="muted">Aucun litige.</td></tr>}</tbody>
    </table>
    <h2>Organisations</h2>
    <table>
      <thead><tr><th>Nom</th><th>Type</th><th>SIRET</th><th>Validée</th><th>Créditer (€)</th></tr></thead>
      <tbody>{orgs.map(o => (
        <tr key={o.id}><td>{o.raison_sociale}</td><td>{o.type}</td><td>{o.siret}</td>
          <td><button className="ghost" onClick={() => act('valider_organisation', { p_org: o.id, p_validee: !o.validee })}>{o.validee ? 'Oui' : 'Non — valider'}</button></td>
          <td>{o.type === 'acheteur' && <><input size={6} value={montant[o.id] ?? ''} onChange={e => setMontant({ ...montant, [o.id]: e.target.value })} />
            <button className="ghost" onClick={() => act('crediter_portefeuille', { p_org: o.id, p_montant: Number(montant[o.id]) })}>OK</button></>}</td></tr>))}</tbody>
    </table>
  </>);
}
