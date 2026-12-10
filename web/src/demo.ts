// Mode démonstration : base en mémoire qui imite les appels Supabase utilisés par l'application.
type Row = Record<string, any>;
const H = 3600e3;
const ago = (h: number) => new Date(Date.now() - h * H).toISOString();
const id = () => crypto.randomUUID();

const ORG = { op: 'o-op', four: 'o-four', ach: 'o-ach' };
const db: Record<string, Row[]> = {
  organisations: [
    { id: ORG.op, type: 'operateur', raison_sociale: 'Administration', siret: null, validee: true },
    { id: ORG.four, type: 'fournisseur', raison_sociale: 'Média Énergie', siret: '81234567800012', validee: true },
    { id: ORG.ach, type: 'acheteur', raison_sociale: 'Reno Soluces', siret: '90123456700011', validee: true },
    { id: 'o-ach2', type: 'acheteur', raison_sociale: 'Isol Sud Rénovation', siret: '85555555500019', validee: false },
  ],
  utilisateurs: [
    { id: 'u-op', organisation_id: ORG.op }, { id: 'u-four', organisation_id: ORG.four }, { id: 'u-ach', organisation_id: ORG.ach },
  ],
  portefeuilles: [{ organisation_id: ORG.op, solde: 0 }, { organisation_id: ORG.four, solde: 412.5 }, { organisation_id: ORG.ach, solde: 150 }],
  mouvements: [
    { id: id(), organisation_id: ORG.ach, montant: 200, type: 'recharge', reference: null, created_at: ago(72) },
    { id: id(), organisation_id: ORG.ach, montant: -22.5, type: 'achat', reference: 'l-vendu', created_at: ago(30) },
    { id: id(), organisation_id: ORG.ach, montant: -27.5, type: 'achat', reference: 'l-vendu2', created_at: ago(10) },
  ],
  offres: [
    { id: 'of1', fournisseur_id: ORG.four, metier: 'Pompe à chaleur', departements: ['11', '34', '66'], canaux: ['SEO', 'Facebook'], mode: 'achat_direct', prix_depart: 38, prix_plancher: 20, baisse_horaire_pct: 4, exclusif: true, actif: true, created_at: ago(200) },
    { id: 'of2', fournisseur_id: ORG.four, metier: 'Panneaux solaires', departements: [], canaux: ['Google Ads', 'Emailing'], mode: 'achat_direct', prix_depart: 34, prix_plancher: 18, baisse_horaire_pct: 5, exclusif: true, actif: true, created_at: ago(150) },
    { id: 'of3', fournisseur_id: ORG.four, metier: 'Isolation des combles', departements: ['11', '31'], canaux: ['SEO'], mode: 'achat_direct', prix_depart: 30, prix_plancher: 16, baisse_horaire_pct: 3, exclusif: false, actif: true, created_at: ago(100) },
  ],
  leads: [], ventes: [], litiges: [], integrations: [], ordres_permanents: [],
};
const noms = [['Martin', 'Julie'], ['Bernard', 'Luc'], ['Petit', 'Sophie'], ['Durand', 'Marc'], ['Leroy', 'Anne'], ['Moreau', 'Paul'], ['Simon', 'Claire'], ['Laurent', 'Hugo'], ['Garcia', 'Léa'], ['Roux', 'Théo'], ['Faure', 'Inès'], ['Blanc', 'Karim']];
const deps = ['11', '34', '66', '11', '31', '11', '34', '11', '66', '31', '11', '34'];
noms.forEach(([n, p], i) => {
  const of = db.offres[i % 3];
  db.leads.push({ id: `l${i}`, offre_id: of.id, fournisseur_id: ORG.four, nom: n, prenom: p, telephone: `06 1${i} 2${i} 3${i} 4${i}`, email: `${p.toLowerCase()}@mail.fr`, departement: deps[i], metier: of.metier,
    source: ['seo', 'facebook', 'google ads'][i % 3], collecte_le: ago(2 + i * 3), note_qualite: 10 - (i % 4), statut: 'en_vente', mis_en_vente_le: ago(1 + i * 2.5), motif_rejet: null, created_at: ago(2 + i * 3) });
});
db.leads.push(
  { id: 'l-vendu', offre_id: 'of1', fournisseur_id: ORG.four, nom: 'Colin', prenom: 'Marie', telephone: '06 98 76 54 32', email: 'marie.colin@mail.fr', departement: '11', metier: 'Pompe à chaleur', source: 'seo', collecte_le: ago(40), note_qualite: 9, statut: 'vendu', mis_en_vente_le: ago(38), motif_rejet: null, created_at: ago(40) },
  { id: 'l-vendu2', offre_id: 'of2', fournisseur_id: ORG.four, nom: 'Perrin', prenom: 'Denis', telephone: '06 11 22 33 44', email: 'd.perrin@mail.fr', departement: '34', metier: 'Panneaux solaires', source: 'google ads', collecte_le: ago(14), note_qualite: 8, statut: 'en_litige', mis_en_vente_le: ago(12), motif_rejet: null, created_at: ago(14) },
  { id: 'l-rej', offre_id: 'of1', fournisseur_id: ORG.four, nom: 'Test', prenom: 'Doublon', telephone: '0600000000', email: null, departement: '11', metier: 'Pompe à chaleur', source: 'seo', collecte_le: ago(5), note_qualite: 5, statut: 'rejete', mis_en_vente_le: null, motif_rejet: 'Doublon', created_at: ago(5) });
db.ventes.push(
  { id: 'v1', lead_id: 'l-vendu', acheteur_id: ORG.ach, prix: 22.5, commission: 2.25, prix_fournisseur: 20.25, vendu_le: ago(30), contestable_jusqu_au: new Date(Date.now() + 18 * H).toISOString(), statut: 'vendu' },
  { id: 'v2', lead_id: 'l-vendu2', acheteur_id: ORG.ach, prix: 27.5, commission: 2.75, prix_fournisseur: 24.75, vendu_le: ago(10), contestable_jusqu_au: new Date(Date.now() + 38 * H).toISOString(), statut: 'en_litige' });
db.litiges.push({ id: 'li1', vente_id: 'v2', motif: 'Faux numéro', pieces: [], statut: 'ouvert', decision_le: null, created_at: ago(4) });
db.preuves = [{ lead_id: 'l-vendu', texte_affiche: "J'accepte d'être rappelé par une entreprise de rénovation partenaire", url_collecte: 'https://aides-renovation.example/formulaire', recueilli_le: ago(40), partenaires_nommes: ['Reno Soluces', 'Isol Sud'], empreinte: 'a3f9c2e81b7d44f0c9d1' }];

const prixCourant = (l: Row) => {
  const o = db.offres.find(x => x.id === l.offre_id)!;
  const h = Math.floor((Date.now() - new Date(l.mis_en_vente_le).getTime()) / H);
  return Math.round(Math.max(o.prix_plancher, o.prix_depart * (1 - (o.baisse_horaire_pct / 100) * h)) * 100) / 100;
};

let user: string | null = null;
const listeners: ((e: string, s: any) => void)[] = [];
const sess = () => (user ? { user: { id: user } } : null);

function attach(table: string, r: Row) {
  const o = { ...r };
  if (table === 'ventes') o.leads = db.leads.find(l => l.id === r.lead_id);
  if (table === 'litiges') { const v = db.ventes.find(x => x.id === r.vente_id)!; o.ventes = { ...v, leads: db.leads.find(l => l.id === v.lead_id) }; }
  return o;
}
const view = () => db.leads.filter(l => l.statut === 'en_vente').map(l => {
  const o = db.offres.find(x => x.id === l.offre_id)!;
  return { id: l.id, metier: l.metier, departement: l.departement, source: l.source, collecte_le: l.collecte_le, note_qualite: l.note_qualite, canaux: o.canaux, exclusif: o.exclusif, prix_depart: o.prix_depart, prix_plancher: o.prix_plancher, baisse_horaire_pct: o.baisse_horaire_pct, prix: prixCourant(l), fournisseur_id: l.fournisseur_id };
});
const myOrg = () => db.utilisateurs.find(u => u.id === user)?.organisation_id as string;
const wallet = (org: string) => db.portefeuilles.find(p => p.organisation_id === org)!;

class Q {
  f: ((r: Row) => boolean)[] = []; ord: [string, boolean] | null = null; lim = 0; op = 'select'; payload: any = null; one = false;
  constructor(public t: string) {}
  select() { return this; }
  eq(c: string, v: any) { this.f.push(r => r[c] === v); return this; }
  neq(c: string, v: any) { this.f.push(r => r[c] !== v); return this; }
  lte(c: string, v: any) { this.f.push(r => r[c] <= v); return this; }
  ilike(c: string, v: string) { const s = v.replace(/%/g, '').toLowerCase(); this.f.push(r => String(r[c]).toLowerCase().includes(s)); return this; }
  order(c: string, o?: { ascending?: boolean }) { this.ord = [c, o?.ascending !== false]; return this; }
  limit(n: number) { this.lim = n; return this; }
  insert(p: Row) { this.op = 'insert'; this.payload = p; return this; }
  update(p: Row) { this.op = 'update'; this.payload = p; return this; }
  maybeSingle() { this.one = true; return this; }
  single() { this.one = true; return this; }
  then(res: (v: any) => any) {
    let data: any;
    if (this.op === 'insert') { const r = { id: id(), created_at: new Date().toISOString(), actif: true, ...this.payload }; (db[this.t] ||= []).push(r); data = r; }
    else {
      const src: Row[] = this.t === 'catalogue' ? view() : (db[this.t] ||= []);
      let rows = src.filter(r => this.f.every(f => f(r)));
      if (this.op === 'update') { rows.forEach(r => Object.assign(r, this.payload)); data = null; }
      else {
        if (this.ord) { const [c, asc] = this.ord; rows = [...rows].sort((a, b) => (a[c] > b[c] ? 1 : -1) * (asc ? 1 : -1)); }
        if (this.lim) rows = rows.slice(0, this.lim);
        rows = rows.map(r => attach(this.t, r));
        data = this.one ? rows[0] ?? null : rows;
      }
    }
    return Promise.resolve({ data, error: null }).then(res);
  }
}

const fail = (m: string) => ({ data: null, error: { message: m } });
const rpc: Record<string, (a: Row) => any> = {
  acheter_lead: a => {
    const l = db.leads.find(x => x.id === a.p_lead); const org = myOrg(); const o = db.organisations.find(x => x.id === org)!;
    if (!o.validee) return fail('Compte en attente de validation');
    if (!l || l.statut !== 'en_vente') return fail('Lead indisponible');
    const px = prixCourant(l); const w = wallet(org);
    if (w.solde < px) return fail('Solde insuffisant');
    w.solde = Math.round((w.solde - px) * 100) / 100;
    db.mouvements.push({ id: id(), organisation_id: org, montant: -px, type: 'achat', reference: l.id, created_at: new Date().toISOString() });
    const c = Math.round(px * 10) / 100;
    db.ventes.push({ id: id(), lead_id: l.id, acheteur_id: org, prix: px, commission: c, prix_fournisseur: px - c, vendu_le: new Date().toISOString(), contestable_jusqu_au: new Date(Date.now() + 48 * H).toISOString(), statut: 'vendu' });
    l.statut = 'vendu'; return { data: null, error: null };
  },
  contester_vente: a => {
    const v = db.ventes.find(x => x.id === a.p_vente)!; v.statut = 'en_litige'; db.leads.find(l => l.id === v.lead_id)!.statut = 'en_litige';
    db.litiges.push({ id: id(), vente_id: v.id, motif: a.p_motif, pieces: [], statut: 'ouvert', decision_le: null, created_at: new Date().toISOString() });
    return { data: null, error: null };
  },
  trancher_litige: a => {
    const li = db.litiges.find(x => x.id === a.p_litige)!; const v = db.ventes.find(x => x.id === li.vente_id)!; const l = db.leads.find(x => x.id === v.lead_id)!;
    if (a.p_accepte) { wallet(v.acheteur_id).solde += v.prix; db.mouvements.push({ id: id(), organisation_id: v.acheteur_id, montant: v.prix, type: 'remboursement', reference: v.id, created_at: new Date().toISOString() }); v.statut = 'rembourse'; l.statut = 'rejete'; l.motif_rejet = 'Litige accepté : ' + li.motif; li.statut = 'accepte'; }
    else { v.statut = 'vendu'; l.statut = 'vendu'; li.statut = 'rejete'; }
    return { data: null, error: null };
  },
  crediter_portefeuille: a => { wallet(a.p_org).solde += a.p_montant; db.mouvements.push({ id: id(), organisation_id: a.p_org, montant: a.p_montant, type: 'recharge', reference: null, created_at: new Date().toISOString() }); return { data: null, error: null }; },
  valider_organisation: a => { db.organisations.find(o => o.id === a.p_org)!.validee = a.p_validee; return { data: null, error: null }; },
  inscrire: () => ({ data: null, error: null }),
  deposer_lead: a => {
    const tel = String(a.p_telephone).replace(/[^0-9+]/g, ''); let motif: string | null = null;
    if (!a.p_texte_consentement || !a.p_url_collecte) motif = 'Preuve de consentement absente';
    else if (!/^(\+33|0033|0)[1-9][0-9]{8}$/.test(tel)) motif = 'Téléphone invalide';
    else if (db.leads.some(l => l.telephone.replace(/\s/g, '') === tel)) motif = 'Doublon';
    const o = db.offres.find(x => x.id === a.p_offre)!; const lid = id();
    db.leads.push({ id: lid, offre_id: o.id, fournisseur_id: ORG.four, nom: a.p_nom, prenom: a.p_prenom, telephone: tel, email: a.p_email, departement: a.p_departement, metier: o.metier, source: a.p_source, collecte_le: a.p_collecte_le, note_qualite: 9, statut: motif ? 'rejete' : 'en_vente', mis_en_vente_le: motif ? null : new Date().toISOString(), motif_rejet: motif, created_at: new Date().toISOString() });
    return { data: { lead_id: lid, statut: motif ? 'rejete' : 'en_vente', motif }, error: null };
  },
};

export const demoClient: any = {
  from: (t: string) => new Q(t),
  rpc: (n: string, a: Row) => Promise.resolve(rpc[n](a)),
  auth: {
    getSession: () => Promise.resolve({ data: { session: sess() } }),
    onAuthStateChange: (cb: any) => { listeners.push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
    signInWithPassword: ({ email }: { email: string }) => { user = /^(admin|op)/.test(email) ? 'u-op' : /^(vendeur|four)/.test(email) ? 'u-four' : 'u-ach'; listeners.forEach(l => l('SIGNED_IN', sess())); return Promise.resolve({ error: null }); },
    signUp: () => Promise.resolve({ error: null }),
    signOut: () => { user = null; listeners.forEach(l => l('SIGNED_OUT', null)); return Promise.resolve({}); },
  },
};
