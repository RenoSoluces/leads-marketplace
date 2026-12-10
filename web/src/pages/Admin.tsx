import { useEffect, useState } from 'react';
import { supabase, euro, dateFr, STATUTS } from '../lib';

type Org = { id: string; type: string; raison_sociale: string; siret: string | null; validee: boolean };
type Lead = { id: string; metier: string; departement: string; statut: string; fournisseur_id: string; telephone: string; note_qualite: number; motif_rejet: string | null; created_at: string };
type Vente = { id: string; prix: number; commission: number; statut: string; vendu_le: string; acheteur_id: string; leads: { metier: string; departement: string; fournisseur_id: string } };
type Lit = { id: string; motif: string; created_at: string; ventes: { prix: number; acheteur_id: string; leads: { telephone: string; metier: string } } };
type Offre = { id: string; fournisseur_id: string; metier: string; departements: string[]; prix_depart: number; prix_plancher: number; baisse_horaire_pct: number; actif: boolean; exclusif: boolean };
type Port = { organisation_id: string; solde: number };

const TABS = [['apercu', 'Vue d\'ensemble'], ['litiges', 'Litiges'], ['leads', 'Leads'], ['ventes', 'Ventes'], ['offres', 'Offres'], ['comptes', 'Comptes']] as const;
const TYPE: Record<string, string> = { acheteur: 'Acheteur', fournisseur: 'Vendeur', operateur: 'Admin' };

export default function Admin() {
  const [tab, setTab] = useState<string>('apercu');
  const [orgs, setOrgs] = useState<Org[]>([]); const [leads, setLeads] = useState<Lead[]>([]); const [ventes, setVentes] = useState<Vente[]>([]);
  const [lits, setLits] = useState<Lit[]>([]); const [offres, setOffres] = useState<Offre[]>([]); const [ports, setPorts] = useState<Port[]>([]);
  const [montant, setMontant] = useState<Record<string, string>>({});

  const load = async () => {
    setOrgs(((await supabase.from('organisations').select('*').neq('type', 'operateur')).data ?? []) as Org[]);
    setLeads(((await supabase.from('leads').select('id,metier,departement,statut,fournisseur_id,telephone,note_qualite,motif_rejet,created_at').order('created_at', { ascending: false })).data ?? []) as Lead[]);
    setVentes(((await supabase.from('ventes').select('id,prix,commission,statut,vendu_le,acheteur_id,leads(metier,departement,fournisseur_id)').order('vendu_le', { ascending: false })).data ?? []) as unknown as Vente[]);
    setLits(((await supabase.from('litiges').select('id,motif,created_at,ventes(prix,acheteur_id,leads(telephone,metier))').eq('statut', 'ouvert')).data ?? []) as unknown as Lit[]);
    setOffres(((await supabase.from('offres').select('*')).data ?? []) as Offre[]);
    setPorts(((await supabase.from('portefeuilles').select('*')).data ?? []) as Port[]);
  };
  useEffect(() => { load(); }, []);
  const nom = (id: string) => orgs.find(o => o.id === id)?.raison_sociale ?? '—';
  const solde = (id: string) => Number(ports.find(p => p.organisation_id === id)?.solde ?? 0);
  const act = async (fn: string, args: object) => { const { error } = await supabase.rpc(fn, args); if (error) alert(error.message); load(); };

  const ca = ventes.filter(v => v.statut !== 'rembourse').reduce((a, v) => a + Number(v.prix), 0);
  const comm = ventes.filter(v => v.statut !== 'rembourse').reduce((a, v) => a + Number(v.commission), 0);
  const rej = leads.filter(l => l.statut === 'rejete').length;

  return (<>
    <h2>Administration</h2>
    <p className="muted">Accès à l'ensemble de la plateforme : leads, ventes, offres, comptes et litiges.</p>
    <div className="tabs">{TABS.map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}{k === 'litiges' && lits.length ? ` (${lits.length})` : ''}</button>)}</div>

    {tab === 'apercu' && <>
      <div className="stats">
        <div className="stat"><span>Volume de ventes</span><b>{euro(ca)}</b></div>
        <div className="stat"><span>Commissions</span><b>{euro(comm)}</b></div>
        <div className="stat"><span>Leads en vente</span><b>{leads.filter(l => l.statut === 'en_vente').length}</b></div>
        <div className="stat"><span>Taux de rejet</span><b>{leads.length ? Math.round(100 * rej / leads.length) : 0} %</b></div>
        <div className="stat"><span>Litiges ouverts</span><b>{lits.length}</b></div>
        <div className="stat"><span>Comptes à valider</span><b>{orgs.filter(o => !o.validee).length}</b></div>
      </div>
      <h3>Dernières ventes</h3>
      <table><thead><tr><th>Date</th><th>Acheteur</th><th>Vendeur</th><th>Métier</th><th>Prix</th><th>Commission</th></tr></thead>
        <tbody>{ventes.slice(0, 6).map(v => <tr key={v.id}><td>{dateFr(v.vendu_le)}</td><td>{nom(v.acheteur_id)}</td><td>{nom(v.leads.fournisseur_id)}</td><td>{v.leads.metier}</td><td>{euro(v.prix)}</td><td>{euro(v.commission)}</td></tr>)}</tbody></table>
    </>}

    {tab === 'litiges' && <table>
      <thead><tr><th>Date</th><th>Acheteur</th><th>Lead</th><th>Prix</th><th>Motif</th><th /></tr></thead>
      <tbody>{lits.map(l => (
        <tr key={l.id}><td>{dateFr(l.created_at)}</td><td>{nom(l.ventes.acheteur_id)}</td><td>{l.ventes.leads.metier} · {l.ventes.leads.telephone}</td><td>{euro(l.ventes.prix)}</td><td>{l.motif}</td>
          <td className="actions"><button onClick={() => act('trancher_litige', { p_litige: l.id, p_accepte: true })}>Rembourser</button>
            <button className="ghost" onClick={() => act('trancher_litige', { p_litige: l.id, p_accepte: false })}>Rejeter</button></td></tr>))}
        {!lits.length && <tr><td colSpan={6} className="muted">Aucun litige ouvert.</td></tr>}</tbody></table>}

    {tab === 'leads' && <table>
      <thead><tr><th>Déposé le</th><th>Vendeur</th><th>Métier</th><th>Dép.</th><th>Téléphone</th><th>Qualité</th><th>Statut</th></tr></thead>
      <tbody>{leads.map(l => <tr key={l.id}><td>{dateFr(l.created_at)}</td><td>{nom(l.fournisseur_id)}</td><td>{l.metier}</td><td>{l.departement}</td><td>{l.telephone}</td><td>{l.note_qualite}/10</td><td>{STATUTS[l.statut]}{l.motif_rejet ? ` : ${l.motif_rejet}` : ''}</td></tr>)}</tbody></table>}

    {tab === 'ventes' && <table>
      <thead><tr><th>Date</th><th>Acheteur</th><th>Vendeur</th><th>Métier</th><th>Prix</th><th>Commission</th><th>Statut</th></tr></thead>
      <tbody>{ventes.map(v => <tr key={v.id}><td>{dateFr(v.vendu_le)}</td><td>{nom(v.acheteur_id)}</td><td>{nom(v.leads.fournisseur_id)}</td><td>{v.leads.metier}</td><td>{euro(v.prix)}</td><td>{euro(v.commission)}</td><td>{STATUTS[v.statut] ?? v.statut}</td></tr>)}</tbody></table>}

    {tab === 'offres' && <table>
      <thead><tr><th>Vendeur</th><th>Métier</th><th>Zone</th><th>Départ</th><th>Plancher</th><th>Baisse/h</th><th>Vente</th><th /></tr></thead>
      <tbody>{offres.map(o => <tr key={o.id}><td>{nom(o.fournisseur_id)}</td><td>{o.metier}</td><td>{o.departements.join(', ') || 'France'}</td><td>{euro(o.prix_depart)}</td><td>{euro(o.prix_plancher)}</td><td>{o.baisse_horaire_pct} %</td><td>{o.exclusif ? 'Exclusive' : 'Partagée'}</td>
        <td><button className="ghost" onClick={async () => { await supabase.from('offres').update({ actif: !o.actif }).eq('id', o.id); load(); }}>{o.actif ? 'Active' : 'En pause'}</button></td></tr>)}</tbody></table>}

    {tab === 'comptes' && <table>
      <thead><tr><th>Nom</th><th>Rôle</th><th>SIRET</th><th>Solde</th><th>Validé</th><th>Créditer (€)</th></tr></thead>
      <tbody>{orgs.map(o => (
        <tr key={o.id}><td>{o.raison_sociale}</td><td>{TYPE[o.type]}</td><td>{o.siret}</td><td>{euro(solde(o.id))}</td>
          <td><button className="ghost" onClick={() => act('valider_organisation', { p_org: o.id, p_validee: !o.validee })}>{o.validee ? 'Oui' : 'Non, valider'}</button></td>
          <td><div className="actions"><input size={6} value={montant[o.id] ?? ''} onChange={e => setMontant({ ...montant, [o.id]: e.target.value })} />
            <button className="ghost" onClick={() => { act('crediter_portefeuille', { p_org: o.id, p_montant: Number(montant[o.id]) }); setMontant({ ...montant, [o.id]: '' }); }}>OK</button></div></td></tr>))}</tbody></table>}
  </>);
}
