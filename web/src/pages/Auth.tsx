import { FormEvent, useState } from 'react';
import { supabase, OrgType, DEMO } from '../lib';
import { useSession } from '../session';

export default function Auth() {
  const { session, refresh } = useSession();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState(''); const [pwd, setPwd] = useState('');
  const [type, setType] = useState<OrgType>('acheteur');
  const [nom, setNom] = useState(''); const [siret, setSiret] = useState('');
  const [err, setErr] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr('');
    if (session) { // connecté mais sans organisation : terminer l'inscription
      const { error } = await supabase.rpc('inscrire', { p_type: type, p_raison_sociale: nom, p_siret: siret || null });
      if (error) return setErr(error.message); return refresh();
    }
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password: pwd });
      if (error) setErr(error.message);
    } else {
      const { error } = await supabase.auth.signUp({ email, password: pwd });
      if (error) setErr(error.message);
    }
  }

  if (DEMO) {
    const go = (e: string) => supabase.auth.signInWithPassword({ email: e, password: 'x' });
    return (
      <div>
        <div className="hero">
          <div className="logo" style={{ justifyContent: 'center' }}><i /> Leads Marketplace</div>
          <h1>Achetez et vendez des leads rénovation, <em>preuve de consentement incluse</em></h1>
          <p>Des leads vérifiés, au prix du moment, livrés dans votre CRM. Chaque lead arrive avec sa preuve de consentement.</p>
          <div className="pillrow"><span>Prix qui baisse chaque heure</span><span>Achats automatiques</span><span>Contestation sous 48 h</span><span>Livraison dans votre CRM</span></div>
        </div>
        <div className="roles">
          <button className="role" onClick={() => go('acheteur@demo')}><h3>Entreprise de rénovation</h3><p>Je cherche des leads : pompe à chaleur, solaire, isolation…</p><span className="go">Voir le catalogue →</span></button>
          <button className="role" onClick={() => go('fournisseur@demo')}><h3>Fournisseur de leads</h3><p>Je vends mes leads et je suis payé à chaque vente.</p><span className="go">Gérer mes offres →</span></button>
          <button className="role" onClick={() => go('op@demo')}><h3>Opérateur</h3><p>Je valide les comptes, je contrôle et j'arbitre les litiges.</p><span className="go">Ouvrir l'espace →</span></button>
        </div>
        <p className="muted" style={{ textAlign: 'center', marginTop: 30 }}>Version de démonstration : données fictives, rien n'est enregistré.</p>
      </div>
    );
  }

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>Leads Marketplace</h1>
      {!session ? (<>
        <input type="email" placeholder="Courriel" value={email} onChange={e => setEmail(e.target.value)} required />
        <input type="password" placeholder="Mot de passe" value={pwd} onChange={e => setPwd(e.target.value)} required minLength={8} />
        <button>{mode === 'login' ? 'Se connecter' : 'Créer le compte'}</button>
        <a onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? 'Créer un compte' : 'J\'ai déjà un compte'}</a>
      </>) : (<>
        <p>Dernière étape : votre entreprise.</p>
        <select value={type} onChange={e => setType(e.target.value as OrgType)}>
          <option value="acheteur">J'achète des leads (entreprise de rénovation)</option>
          <option value="fournisseur">Je vends des leads (fournisseur)</option>
        </select>
        <input placeholder="Raison sociale" value={nom} onChange={e => setNom(e.target.value)} required />
        <input placeholder="SIRET" value={siret} onChange={e => setSiret(e.target.value)} />
        <button>Valider</button>
        <a onClick={() => supabase.auth.signOut()}>Changer de compte</a>
      </>)}
      {err && <p className="error">{err}</p>}
    </form>
  );
}
