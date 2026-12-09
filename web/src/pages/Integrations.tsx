import { FormEvent, useEffect, useState } from 'react';
import { supabase } from '../lib';
import { useSession } from '../session';

type I = { id: string; type: string; configuration: { url?: string }; actif: boolean };

export default function Integrations() {
  const { org } = useSession();
  const [rows, setRows] = useState<I[]>([]);
  const [url, setUrl] = useState('');
  const load = () => supabase.from('integrations').select('*').then(({ data }) => setRows((data ?? []) as I[]));
  useEffect(() => { load(); }, []);

  async function add(e: FormEvent) {
    e.preventDefault();
    await supabase.from('integrations').insert({ acheteur_id: org!.id, type: 'webhook', configuration: { url } });
    setUrl(''); load();
  }
  return (<>
    <h2>Intégrations</h2>
    <p className="muted">Webhook : chaque lead acheté sera envoyé en JSON (POST) à l'adresse indiquée. Connecteur Renova et autres CRM : à venir.</p>
    <form className="filters" onSubmit={add}>
      <input placeholder="https://votre-serveur.fr/webhook" value={url} onChange={e => setUrl(e.target.value)} type="url" required />
      <button>Ajouter</button>
    </form>
    <table><tbody>{rows.map(i => (
      <tr key={i.id}><td>{i.type}</td><td>{i.configuration.url}</td>
        <td><button className="ghost" onClick={async () => { await supabase.from('integrations').update({ actif: !i.actif }).eq('id', i.id); load(); }}>{i.actif ? 'Actif' : 'En pause'}</button></td></tr>))}
      {!rows.length && <tr><td className="muted">Aucune intégration.</td></tr>}</tbody></table>
  </>);
}
