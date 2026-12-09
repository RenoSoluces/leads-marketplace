import { useEffect, useState } from 'react';
import { supabase, euro, dateFr, STATUTS } from '../lib';

type V = { id: string; prix: number; prix_fournisseur: number; statut: string; vendu_le: string; leads: { metier: string; departement: string } };
type L = { id: string; metier: string; departement: string; statut: string; motif_rejet: string | null; created_at: string };

export default function Ventes() {
  const [ventes, setVentes] = useState<V[]>([]);
  const [leads, setLeads] = useState<L[]>([]);
  useEffect(() => {
    supabase.from('ventes').select('id,prix,prix_fournisseur,statut,vendu_le,leads(metier,departement)').order('vendu_le', { ascending: false }).then(({ data }) => setVentes((data ?? []) as unknown as V[]));
    supabase.from('leads').select('id,metier,departement,statut,motif_rejet,created_at').order('created_at', { ascending: false }).limit(200).then(({ data }) => setLeads((data ?? []) as L[]));
  }, []);
  const rejetes = leads.filter(l => l.statut === 'rejete').length;
  return (<>
    <h2>Mes ventes</h2>
    <p className="muted">{leads.length} leads déposés · {rejetes} rejetés ({leads.length ? Math.round(100 * rejetes / leads.length) : 0} %). Le paiement est versé sur votre portefeuille à la fin du délai de contestation.</p>
    <table>
      <thead><tr><th>Date</th><th>Métier</th><th>Dép.</th><th>Prix de vente</th><th>Pour vous</th><th>Statut</th></tr></thead>
      <tbody>{ventes.map(v => <tr key={v.id}><td>{dateFr(v.vendu_le)}</td><td>{v.leads.metier}</td><td>{v.leads.departement}</td><td>{euro(v.prix)}</td><td>{euro(v.prix_fournisseur)}</td><td>{v.statut}</td></tr>)}
        {!ventes.length && <tr><td colSpan={6} className="muted">Aucune vente.</td></tr>}</tbody>
    </table>
    <h3>Tous mes leads</h3>
    <table>
      <thead><tr><th>Déposé le</th><th>Métier</th><th>Dép.</th><th>Statut</th><th>Motif</th></tr></thead>
      <tbody>{leads.map(l => <tr key={l.id}><td>{dateFr(l.created_at)}</td><td>{l.metier}</td><td>{l.departement}</td><td>{STATUTS[l.statut]}</td><td>{l.motif_rejet}</td></tr>)}</tbody>
    </table>
  </>);
}
