import { FormEvent, useEffect, useState } from 'react';
import { supabase } from '../lib';

type O = { id: string; metier: string };
type Res = { ligne: number; statut: string; motif: string | null };

// CSV attendu (séparateur « ; » ou « , ») : nom;prenom;telephone;email;departement;source;date_collecte;texte_consentement;url_collecte;partenaires
export default function Deposer() {
  const [offres, setOffres] = useState<O[]>([]);
  const [offre, setOffre] = useState('');
  const [csv, setCsv] = useState('');
  const [res, setRes] = useState<Res[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { supabase.from('offres').select('id,metier').eq('actif', true).then(({ data }) => { setOffres((data ?? []) as O[]); if (data?.[0]) setOffre(data[0].id); }); }, []);

  async function envoyer(e: FormEvent) {
    e.preventDefault(); setBusy(true); setRes([]);
    const lignes = csv.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const out: Res[] = [];
    for (let i = 0; i < lignes.length; i++) {
      const c = lignes[i].split(lignes[i].includes(';') ? ';' : ',').map(s => s.trim());
      if (i === 0 && /telephone/i.test(lignes[i])) continue;
      const { data, error } = await supabase.rpc('deposer_lead', {
        p_offre: offre, p_nom: c[0], p_prenom: c[1], p_telephone: c[2], p_email: c[3], p_departement: c[4], p_source: c[5],
        p_collecte_le: c[6] ? new Date(c[6]).toISOString() : new Date().toISOString(),
        p_texte_consentement: c[7] ?? '', p_url_collecte: c[8] ?? '', p_ip: null, p_partenaires: (c[9] ?? '').split('|').filter(Boolean) });
      out.push(error ? { ligne: i + 1, statut: 'erreur', motif: error.message } : { ligne: i + 1, statut: data.statut, motif: data.motif });
    }
    setRes(out); setBusy(false);
  }

  return (<>
    <h2>Déposer des leads</h2>
    <p className="muted">Un lead sans preuve de consentement (texte affiché, page de collecte) est refusé. Les doublons sur 90 jours, les téléphones invalides et les leads hors zone sont refusés automatiquement.</p>
    <form className="card" onSubmit={envoyer}>
      <select value={offre} onChange={e => setOffre(e.target.value)} required>{offres.map(o => <option key={o.id} value={o.id}>{o.metier}</option>)}</select>
      <textarea rows={8} value={csv} onChange={e => setCsv(e.target.value)} placeholder={'nom;prenom;telephone;email;departement;source;date_collecte;texte_consentement;url_collecte;partenaires\nMartin;Julie;0612345678;julie@mail.fr;11;seo;2026-12-08;J\'accepte d\'être rappelée par…;https://site.fr/formulaire;Entreprise A|Entreprise B'} />
      <button disabled={busy || !offre}>{busy ? 'Envoi…' : 'Déposer'}</button>
    </form>
    {res.length > 0 && <table><thead><tr><th>Ligne</th><th>Résultat</th><th>Motif</th></tr></thead>
      <tbody>{res.map(r => <tr key={r.ligne}><td>{r.ligne}</td><td>{r.statut === 'en_vente' ? 'En vente' : r.statut === 'rejete' ? 'Rejeté' : 'Erreur'}</td><td>{r.motif}</td></tr>)}</tbody></table>}
  </>);
}
