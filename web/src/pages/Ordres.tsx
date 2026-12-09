import { FormEvent, useEffect, useState } from 'react';
import { supabase, euro } from '../lib';
import { useSession } from '../session';

type O = { id: string; metier: string; departements: string[]; prix_max: number; budget: number; actif: boolean };

export default function Ordres() {
  const { org } = useSession();
  const [rows, setRows] = useState<O[]>([]);
  const [f, setF] = useState({ metier: '', deps: '', prix_max: '', budget: '' });
  const load = () => supabase.from('ordres_permanents').select('*').order('created_at', { ascending: false }).then(({ data }) => setRows((data ?? []) as O[]));
  useEffect(() => { load(); }, []);

  async function add(e: FormEvent) {
    e.preventDefault();
    await supabase.from('ordres_permanents').insert({
      acheteur_id: org!.id, metier: f.metier, departements: f.deps.split(',').map(s => s.trim()).filter(Boolean),
      prix_max: Number(f.prix_max), budget: Number(f.budget) });
    setF({ metier: '', deps: '', prix_max: '', budget: '' }); load();
  }
  return (<>
    <h2>Ordres permanents</h2>
    <p className="muted">Achat automatique dès qu'un lead correspondant atteint votre prix maximum, dans la limite du budget et du solde.</p>
    <form className="filters" onSubmit={add}>
      <input placeholder="Métier" value={f.metier} onChange={e => setF({ ...f, metier: e.target.value })} required />
      <input placeholder="Départements (11, 34…) — vide = tous" value={f.deps} onChange={e => setF({ ...f, deps: e.target.value })} />
      <input placeholder="Prix max (€)" value={f.prix_max} onChange={e => setF({ ...f, prix_max: e.target.value })} required />
      <input placeholder="Budget (€)" value={f.budget} onChange={e => setF({ ...f, budget: e.target.value })} required />
      <button>Créer</button>
    </form>
    <table>
      <thead><tr><th>Métier</th><th>Départements</th><th>Prix max</th><th>Budget restant</th><th /></tr></thead>
      <tbody>{rows.map(o => (
        <tr key={o.id}><td>{o.metier}</td><td>{o.departements.join(', ') || 'Tous'}</td><td>{euro(o.prix_max)}</td><td>{euro(o.budget)}</td>
          <td><button className="ghost" onClick={async () => { await supabase.from('ordres_permanents').update({ actif: !o.actif }).eq('id', o.id); load(); }}>{o.actif ? 'Actif' : 'En pause'}</button></td></tr>))}
        {!rows.length && <tr><td colSpan={5} className="muted">Aucun ordre.</td></tr>}</tbody>
    </table>
  </>);
}
