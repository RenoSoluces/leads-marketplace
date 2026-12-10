import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { supabase, euro } from './lib';
import { useSession } from './session';
import Auth from './pages/Auth';
import Catalogue from './pages/Catalogue';
import MesLeads from './pages/MesLeads';
import Portefeuille from './pages/Portefeuille';
import Integrations from './pages/Integrations';
import Ordres from './pages/Ordres';
import Offres from './pages/Offres';
import Deposer from './pages/Deposer';
import Ventes from './pages/Ventes';
import Admin from './pages/Admin';

export default function App() {
  const { session, org, solde, loading } = useSession();
  if (loading) return <p className="center">Chargement…</p>;
  if (!session || !org) return <Auth />;

  const liens: Record<string, [string, string][]> = {
    acheteur: [['/', 'Catalogue'], ['/leads', 'Mes leads'], ['/ordres', 'Ordres permanents'], ['/integrations', 'Intégrations'], ['/portefeuille', 'Portefeuille']],
    fournisseur: [['/', 'Mes offres'], ['/deposer', 'Déposer des leads'], ['/ventes', 'Mes ventes'], ['/portefeuille', 'Portefeuille']],
    operateur: [],
  };
  const home = org.type === 'acheteur' ? <Catalogue /> : org.type === 'fournisseur' ? <Offres /> : <Admin />;

  return (
    <div className="app">
      <header>
        <span className="logo"><i /> Leads Marketplace</span>
        <nav>{liens[org.type].map(([to, t]) => <NavLink key={to} to={to} end={to === '/'}>{t}</NavLink>)}</nav>
        <span className="grow" />
        <span className="muted">{org.raison_sociale}</span><span className="role-badge">{org.type === 'operateur' ? 'Admin' : org.type === 'fournisseur' ? 'Vendeur' : 'Acheteur'}</span>{org.type !== 'operateur' && <span className="chipwallet">Solde {euro(solde)}</span>}
        <button className="ghost" onClick={() => supabase.auth.signOut()}>Quitter</button>
      </header>
      {!org.validee && org.type !== 'operateur' && (
        <div className="banner">Compte en attente de validation : vous pouvez explorer, mais acheter ou déposer des leads sera possible après validation par l'opérateur.</div>
      )}
      <main>
        <Routes>
          <Route path="/" element={home} />
          {org.type === 'acheteur' && <>
            <Route path="/leads" element={<MesLeads />} />
            <Route path="/ordres" element={<Ordres />} />
            <Route path="/integrations" element={<Integrations />} />
          </>}
          {org.type === 'fournisseur' && <>
            <Route path="/deposer" element={<Deposer />} />
            <Route path="/ventes" element={<Ventes />} />
          </>}
          {org.type !== 'operateur' && <Route path="/portefeuille" element={<Portefeuille />} />}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
}
