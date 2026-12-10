import { FormEvent, useEffect, useState } from 'react';
import { supabase, euro } from '../lib';
import { useSession } from '../session';

type O = { id: string; metier: string; departements: string[]; canaux: string[]; prix_depart: number; prix_plancher: number; baisse_horaire_pct: number; exclusif: boolean; actif: boolean };
const CANAUX = ['SEO', 'Google Ads', 'Facebook', 'Instagram', 'Emailing', 'SMS', 'Bing Ads', 'Taboola', 'Robot IA'];

export default function Offres() {
  const { org } = useSession();
  const [rows, setRows] = useState<O[]>([]);
  const [f, setF] = useState({ metier: '', deps: '', depart: '', plancher: '', baisse: '5', excl: true, canaux: [] as string[] });
  const load = () => supabase.from('offres').select('*').eq('fournisseur_id', org!.id).order('created_at', { ascending: false }).then(({ data }) => setRows((data ?? []) as O[]));
  useEffect(() => { load(); }, []);

  async function add(e: FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('offres').insert({
      fournisseur_id: org!.id, metier: f.metier, mode: 'achat_direct',
      departements: f.deps.split(',').map(s => s.trim()).filter(Boolean), canaux: f.canaux,
      prix_depart: Number(f.depart), prix_plancher: Number(f.plancher), baisse_horaire_pct: Number(f.baisse), exclusif: f.excl });
    if (error) return alert(error.message);
    setF({ ...f, metier: '', deps: '', depart: '', plancher: '' }); load();
  }
  const toggle = (c: string) => setF({ ...f, canaux: f.canaux.includes(c) ? f.canaux.filter(x => x !== c) : [...f.canaux, c] });

  return (<>
    <h2>Mes offres</h2>
    <form className="card" onSubmit={add}>
      <div className="filters">
        <input placeholder="Métier (pompe à chaleur…)" value={f.metier} onChange={e => setF({ ...f, metier: e.target.value })} required />
        <input placeholder="Départements (vide = tous)" value={f.deps} onChange={e => setF({ ...f, deps: e.target.value })} />
        <input placeholder="Prix de départ (€)" value={f.depart} onChange={e => setF({ ...f, depart: e.target.value })} required />
        <input placeholder="Prix plancher (€)" value={f.plancher} onChange={e => setF({ ...f, plancher: e.target.value })} required />
        <input placeholder="Baisse par heure (%)" value={f.baisse} onChange={e => setF({ ...f, baisse: e.target.value })} required />
      </div>
      <div className="muted" style={{ marginTop: 8 }}>Canaux d'acquisition</div><div className="chips">{CANAUX.map(c => <label key={c}><input type="checkbox" checked={f.canaux.includes(c)} onChange={() => toggle(c)} /> {c}</label>)}</div>
      <label><input type="checkbox" checked={f.excl} onChange={e => setF({ ...f, excl: e.target.checked })} /> Vente exclusive</label>{' '}
      <button>Créer l'offre</button>
    </form>
    <table>
      <thead><tr><th>Métier</th><th>Zone</th><th>Canaux</th><th>Départ</th><th>Plancher</th><th>Baisse/h</th><th /></tr></thead>
      <tbody>{rows.map(o => (
        <tr key={o.id}><td>{o.metier}</td><td>{o.departements.join(', ') || 'France'}</td><td>{o.canaux.join(', ')}</td>
          <td>{euro(o.prix_depart)}</td><td>{euro(o.prix_plancher)}</td><td>{o.baisse_horaire_pct} %</td>
          <td><button className="ghost" onClick={async () => { await supabase.from('offres').update({ actif: !o.actif }).eq('id', o.id); load(); }}>{o.actif ? 'Active' : 'En pause'}</button></td></tr>))}
        {!rows.length && <tr><td colSpan={7} className="muted">Aucune offre : créez-en une avant de déposer des leads.</td></tr>}</tbody>
    </table>
  </>);
}
