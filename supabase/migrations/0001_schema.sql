-- Schéma V1 de la place de marché de leads (à valider avant application)
create extension if not exists pgcrypto;

create type org_type as enum ('fournisseur','acheteur','operateur');
create type sale_mode as enum ('offre','achat_direct','sur_mesure','abonnement');
create type lead_status as enum ('recu','controle','en_vente','vendu','en_litige','comptabilise','rejete');
create type dispute_status as enum ('ouvert','accepte','rejete');

create table organisations (
  id uuid primary key default gen_random_uuid(),
  type org_type not null,
  raison_sociale text not null,
  siret text,
  validee boolean not null default false,
  created_at timestamptz not null default now()
);

create table utilisateurs (
  id uuid primary key references auth.users(id) on delete cascade,
  organisation_id uuid not null references organisations(id),
  role text not null default 'membre',
  created_at timestamptz not null default now()
);

create table offres (
  id uuid primary key default gen_random_uuid(),
  fournisseur_id uuid not null references organisations(id),
  metier text not null,
  departements text[] not null default '{}',
  canaux text[] not null default '{}',
  mode sale_mode not null,
  prix_depart numeric(10,2) not null check (prix_depart > 0),
  prix_plancher numeric(10,2) not null check (prix_plancher > 0),
  baisse_horaire_pct numeric(5,2) not null default 0,
  volume integer,
  exclusif boolean not null default true,
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  check (prix_plancher <= prix_depart)
);

create table leads (
  id uuid primary key default gen_random_uuid(),
  offre_id uuid not null references offres(id),
  fournisseur_id uuid not null references organisations(id),
  nom text, prenom text,
  telephone text not null,
  email text,
  departement text not null,
  metier text not null,
  source text,
  collecte_le timestamptz not null,
  note_qualite numeric(3,1) check (note_qualite between 0 and 10),
  statut lead_status not null default 'recu',
  mis_en_vente_le timestamptz,
  created_at timestamptz not null default now()
);
create index leads_dedoublonnage on leads (telephone, metier);
create index leads_catalogue on leads (statut, metier, departement);

-- Journal des preuves : ajout seul
create table preuves_consentement (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads(id),
  texte_affiche text not null,
  url_collecte text not null,
  adresse_ip inet,
  partenaires_nommes text[] not null default '{}',
  recueilli_le timestamptz not null,
  empreinte text not null,
  created_at timestamptz not null default now()
);
create or replace function interdire_modification() returns trigger language plpgsql as $$
begin raise exception 'Table en ajout seul'; end $$;
create trigger preuves_append_only before update or delete on preuves_consentement
  for each row execute function interdire_modification();

create table portefeuilles (
  organisation_id uuid primary key references organisations(id),
  solde numeric(12,2) not null default 0 check (solde >= 0)
);
create table mouvements (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations(id),
  montant numeric(12,2) not null,
  type text not null,
  reference text,
  created_at timestamptz not null default now()
);

create table commandes (
  id uuid primary key default gen_random_uuid(),
  acheteur_id uuid not null references organisations(id),
  offre_id uuid not null references offres(id),
  volume integer not null check (volume > 0),
  prix numeric(10,2) not null,
  statut text not null default 'active',
  created_at timestamptz not null default now()
);

create table ordres_permanents (
  id uuid primary key default gen_random_uuid(),
  acheteur_id uuid not null references organisations(id),
  metier text not null,
  departements text[] not null default '{}',
  prix_max numeric(10,2) not null,
  budget numeric(12,2) not null,
  actif boolean not null default true,
  created_at timestamptz not null default now()
);

create table ventes (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null unique references leads(id),
  acheteur_id uuid not null references organisations(id),
  prix numeric(10,2) not null,
  commission numeric(10,2) not null default 0,
  vendu_le timestamptz not null default now(),
  contestable_jusqu_au timestamptz not null,
  statut text not null default 'vendu'
);

create table litiges (
  id uuid primary key default gen_random_uuid(),
  vente_id uuid not null references ventes(id),
  motif text not null,
  pieces jsonb not null default '[]',
  statut dispute_status not null default 'ouvert',
  decision_le timestamptz,
  created_at timestamptz not null default now()
);

create table integrations (
  id uuid primary key default gen_random_uuid(),
  acheteur_id uuid not null references organisations(id),
  type text not null,
  configuration jsonb not null default '{}',
  actif boolean not null default true
);
create table livraisons (
  id uuid primary key default gen_random_uuid(),
  vente_id uuid not null references ventes(id),
  integration_id uuid not null references integrations(id),
  tentative integer not null default 1,
  resultat text,
  created_at timestamptz not null default now()
);

-- Droits : chaque organisation ne voit que ses données
create or replace function mon_organisation() returns uuid language sql stable security definer as $$
  select organisation_id from utilisateurs where id = auth.uid() $$;

alter table offres enable row level security;
alter table leads enable row level security;
alter table ventes enable row level security;
alter table portefeuilles enable row level security;
alter table mouvements enable row level security;
alter table commandes enable row level security;
alter table ordres_permanents enable row level security;
alter table litiges enable row level security;
alter table integrations enable row level security;
alter table preuves_consentement enable row level security;

create policy offres_fournisseur on offres for all using (fournisseur_id = mon_organisation());
create policy offres_catalogue on offres for select using (actif);
create policy leads_fournisseur on leads for select using (fournisseur_id = mon_organisation());
create policy leads_acheteur on leads for select using (
  exists (select 1 from ventes v where v.lead_id = leads.id and v.acheteur_id = mon_organisation()));
create policy ventes_acheteur on ventes for select using (acheteur_id = mon_organisation());
create policy portefeuille_propre on portefeuilles for select using (organisation_id = mon_organisation());
create policy mouvements_propres on mouvements for select using (organisation_id = mon_organisation());
create policy commandes_propres on commandes for all using (acheteur_id = mon_organisation());
create policy ordres_propres on ordres_permanents for all using (acheteur_id = mon_organisation());
create policy integrations_propres on integrations for all using (acheteur_id = mon_organisation());
create policy preuves_acheteur on preuves_consentement for select using (
  exists (select 1 from ventes v where v.lead_id = preuves_consentement.lead_id and v.acheteur_id = mon_organisation()));
