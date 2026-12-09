import { useCallback, useEffect, useState } from 'react';
import { supabase, euro, dateFr } from '../lib';
import { useSession } from '../session';

type Row = { id: string; metier: string; departement: string; source: string | null; collecte_le: string; note_qualite: number; canaux: string[]; exclusif: boolean; prix: number };

export default function Catalogue() {
  const { refresh } = useSession();
  const [rows, setRows] = useState<Row[]>([]);
  const [metier, setMetier] = useState(''); const [dep, setDep] = useState(''); const [pmax, setPmax] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    let q = supabase.from('catalogue').select('*').order('prix');
    if (metier) q = q.ilike('metier', `%${metier}%`);
    if (dep) q = q.eq('departement', dep);
    if (pmax) q = q.lte('prix', Number(pmax));
    const { data } = await q; setRows((data ?? []) as Row[]);
  }, [metier, dep, pmax]);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  async function acheter(r: Row) {
    if (!confirm(`Acheter ce lead ${r.metier} (${r.departement}) pour ${euro(r.prix)} ?`)) return;
    const { error } = await supabase.rpc('acheter_lead', { p_lead: r.id });
    setMsg(error ? error.message : 'Lead acheté : retrouvez-le dans « Mes leads ».');
    await load(); await refresh();
  }

  return (<>
    <h2>Catalogue</h2>
    <div className="filters">
      <input placeholder="Métier (pompe à chaleur…)" value={metier} onChange={e => setMetier(e.target.value)} />
      <input placeholder="Département" value={dep} onChange={e => setDep(e.target.value)} />
      <input placeholder="Prix max (€)" value={pmax} onChange={e => setPmax(e.target.value)} />
    </div>
    {msg && <p className="notice">{msg}</p>}
    <table>
      <thead><tr><th>Métier</th><th>Dép.</th><th>Source</th><th>Collecté</th><th>Qualité</th><th>Vente</th><th>Prix actuel</th><th /></tr></thead>
      <tbody>{rows.map(r => (
        <tr key={r.id}>
          <td>{r.metier}</td><td>{r.departement}</td><td>{r.source ?? ''}</td><td>{dateFr(r.collecte_le)}</td>
          <td>{r.note_qualite}/10</td><td>{r.exclusif ? 'Exclusif' : 'Partagé'}</td><td><strong>{euro(r.prix)}</strong></td>
          <td><button onClick={() => acheter(r)}>Acheter</button></td>
        </tr>))}
        {!rows.length && <tr><td colSpan={8} className="muted">Aucun lead en vente pour ces filtres.</td></tr>}
      </tbody>
    </table>
    <p className="muted">Le prix baisse chaque heure jusqu'au plancher fixé par le fournisseur. Premier arrivé, premier servi.</p>
  </>);
}
