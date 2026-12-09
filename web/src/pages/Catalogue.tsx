import { useCallback, useEffect, useState } from 'react';
import { supabase, euro } from '../lib';
import { useSession } from '../session';

type Row = { id: string; metier: string; departement: string; source: string | null; collecte_le: string; note_qualite: number; canaux: string[]; exclusif: boolean; prix: number; prix_depart: number; prix_plancher: number; baisse_horaire_pct: number };
const METIERS = ['Pompe à chaleur', 'Panneaux solaires', 'Isolation des combles'];

export default function Catalogue() {
  const { refresh, solde } = useSession();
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
    const { error } = await supabase.rpc('acheter_lead', { p_lead: r.id });
    setMsg(error ? error.message : `Lead acheté pour ${euro(r.prix)} : retrouvez-le dans « Mes leads ».`);
    await load(); await refresh();
  }
  const moy = rows.length ? rows.reduce((a, r) => a + Number(r.prix), 0) / rows.length : 0;

  return (<>
    <h2>Catalogue</h2>
    <p className="muted">Leads disponibles maintenant. Le prix baisse chaque heure jusqu'au plancher : premier arrivé, premier servi.</p>
    <div className="stats">
      <div className="stat"><span>Leads en vente</span><b>{rows.length}</b></div>
      <div className="stat"><span>Prix moyen</span><b>{euro(moy)}</b></div>
      <div className="stat"><span>Votre solde</span><b>{euro(solde)}</b></div>
    </div>
    <div className="filters">
      <select value={metier} onChange={e => setMetier(e.target.value)}><option value="">Tous les métiers</option>{METIERS.map(m => <option key={m}>{m}</option>)}</select>
      <input placeholder="Département" value={dep} onChange={e => setDep(e.target.value)} size={10} />
      <input placeholder="Prix max (€)" value={pmax} onChange={e => setPmax(e.target.value)} size={10} />
    </div>
    {msg && <p className="notice">{msg}</p>}
    <div className="grid">
      {rows.map(r => {
        const pct = r.prix_depart > r.prix_plancher ? Math.round(100 * (r.prix - r.prix_plancher) / (r.prix_depart - r.prix_plancher)) : 0;
        return (
          <div className="offer" key={r.id}>
            <div className="top"><span className="tag">{r.metier}</span><span className="muted">Dép. {r.departement}</span></div>
            <div className="price">{euro(r.prix)}<small>/ lead</small></div>
            <div><div className="bar"><i style={{ width: `${pct}%` }} /></div>
              <div className="muted" style={{ marginTop: 6 }}>Plancher {euro(r.prix_plancher)} · −{r.baisse_horaire_pct} % par heure</div></div>
            <div className="badges">
              <span className="badge ok">Consentement prouvé</span>
              <span className="badge">{r.exclusif ? 'Exclusif' : 'Partagé'}</span>
              <span className="badge">Qualité {r.note_qualite}/10</span>
              {r.source && <span className="badge">{r.source}</span>}
            </div>
            <button onClick={() => acheter(r)}>Acheter maintenant</button>
          </div>);
      })}
    </div>
    {!rows.length && <p className="muted">Aucun lead en vente pour ces filtres.</p>}
  </>);
}
