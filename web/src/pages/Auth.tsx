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

  return (
    <div className="login"><div className="logo" style={{ justifyContent: 'center', marginBottom: 18 }}><i /> Leads Marketplace</div>
    <form className="box" onSubmit={submit}>
      <h1>{session ? 'Finaliser l\'inscription' : mode === 'login' ? 'Connexion' : 'Créer un compte'}</h1>
      {!session ? (<>
        <input type="email" placeholder="Courriel" autoFocus value={email} onChange={e => setEmail(e.target.value)} required />
        <input type="password" placeholder="Mot de passe" value={pwd} onChange={e => setPwd(e.target.value)} required minLength={DEMO ? 1 : 8} />
        <button>{mode === 'login' ? 'Se connecter' : 'Créer le compte'}</button>
        <a onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? 'Créer un compte' : 'J\'ai déjà un compte'}</a>
      </>) : (<>
        <p>Dernière étape : votre entreprise.</p>
        <select value={type} onChange={e => setType(e.target.value as OrgType)}>
          <option value="acheteur">J'achète des leads (entreprise de rénovation)</option>
          <option value="fournisseur">Je vends des leads (vendeur)</option>
        </select>
        <input placeholder="Raison sociale" value={nom} onChange={e => setNom(e.target.value)} required />
        <input placeholder="SIRET" value={siret} onChange={e => setSiret(e.target.value)} />
        <button>Valider</button>
        <a onClick={() => supabase.auth.signOut()}>Changer de compte</a>
      </>)}
      {err && <p className="error">{err}</p>}
    </form>
    {DEMO && <div className="hint">Démonstration, mot de passe libre :<br /><code>acheteur@demo</code> · <code>vendeur@demo</code> · <code>admin@demo</code></div>}
    </div>
  );
}
