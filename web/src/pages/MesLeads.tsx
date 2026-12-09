import { useEffect, useState } from 'react';
import { supabase, euro, dateFr, STATUTS } from '../lib';

type V = { id: string; prix: number; statut: string; contestable_jusqu_au: string; vendu_le: string;
  leads: { nom: string | null; prenom: string | null; telephone: string; email: string | null; metier: string; departement: string; note_qualite: number } };

export default function MesLeads() {
  const [rows, setRows] = useState<V[]>([]);
  const [proofs, setProofs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');

  const load = async () => {
    const { data } = await supabase.from('ventes')
      .select('id,prix,statut,contestable_jusqu_au,vendu_le,leads(nom,prenom,telephone,email,metier,departement,note_qualite)')
      .order('vendu_le', { ascending: false });
    setRows((data ?? []) as unknown as V[]);
  };
  useEffect(() => { load(); }, []);

  async function contester(v: V) {
    const motif = prompt('Motif (faux numéro, injoignable après 3 tentatives, hors zone, doublon, refus de rappel) :');
    if (!motif) return;
    const { error } = await supabase.rpc('contester_vente', { p_vente: v.id, p_motif: motif });
    setMsg(error ? error.message : 'Contestation envoyée à l\'opérateur.'); load();
  }
  async function preuve(v: V) {
    const { data: lead } = await supabase.from('ventes').select('lead_id').eq('id', v.id).single();
    const { data } = await supabase.from('preuves_consentement').select('texte_affiche,url_collecte,recueilli_le,partenaires_nommes,empreinte').eq('lead_id', lead!.lead_id).maybeSingle();
    setProofs({ ...proofs, [v.id]: data ? `« ${data.texte_affiche} » — ${data.url_collecte} — ${dateFr(data.recueilli_le)} — partenaires : ${data.partenaires_nommes.join(', ')} — empreinte ${data.empreinte.slice(0, 12)}…` : 'Aucune preuve' });
  }

  return (<>
    <h2>Mes leads</h2>
    {msg && <p className="notice">{msg}</p>}
    <table>
      <thead><tr><th>Contact</th><th>Métier</th><th>Dép.</th><th>Prix</th><th>Statut</th><th>Acheté le</th><th /></tr></thead>
      <tbody>{rows.map(v => {
        const peut = v.statut === 'vendu' && new Date(v.contestable_jusqu_au) > new Date();
        return (<>
          <tr key={v.id}>
            <td>{v.leads.prenom} {v.leads.nom}<br /><small>{v.leads.telephone} · {v.leads.email}</small></td>
            <td>{v.leads.metier}</td><td>{v.leads.departement}</td><td>{euro(v.prix)}</td>
            <td>{v.statut === 'rembourse' ? 'Remboursé' : STATUTS[v.statut] ?? v.statut}</td><td>{dateFr(v.vendu_le)}</td>
            <td className="actions"><button className="ghost" onClick={() => preuve(v)}>Preuve</button>{peut && <button className="ghost" onClick={() => contester(v)}>Contester</button>}</td>
          </tr>
          {proofs[v.id] && <tr key={v.id + 'p'}><td colSpan={7} className="muted">{proofs[v.id]}</td></tr>}
        </>);
      })}
        {!rows.length && <tr><td colSpan={7} className="muted">Aucun lead acheté pour le moment.</td></tr>}
      </tbody>
    </table>
    <p className="muted">Contestation possible jusqu'à la date limite indiquée à l'achat (48 h par défaut).</p>
  </>);
}
