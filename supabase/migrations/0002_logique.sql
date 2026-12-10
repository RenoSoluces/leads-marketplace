-- Logique métier : prix dégressif, dépôt, achat, contestation, paiement des fournisseurs

alter table leads add column if not exists motif_rejet text;
alter table ventes add column if not exists prix_fournisseur numeric(10,2);

create table if not exists reglages (
  id boolean primary key default true check (id),
  commission_pct numeric(5,2) not null default 10,
  delai_contestation_h integer not null default 48,
  doublon_jours integer not null default 90
);
insert into reglages default values on conflict do nothing;

create or replace function est_operateur() returns boolean language sql stable security definer as $$
  select exists (select 1 from organisations o
    join utilisateurs u on u.organisation_id = o.id
    where u.id = auth.uid() and o.type = 'operateur') $$;

-- Prix courant : baisse du pourcentage par heure écoulée, jamais sous le plancher
create or replace function prix_courant(p_lead uuid) returns numeric language sql stable security definer as $$
  select round(greatest(o.prix_plancher,
           o.prix_depart * (1 - o.baisse_horaire_pct / 100.0
             * floor(extract(epoch from (now() - l.mis_en_vente_le)) / 3600))), 2)
  from leads l join offres o on o.id = l.offre_id
  where l.id = p_lead and l.mis_en_vente_le is not null $$;

-- Dépôt d'un lead : refusé sans preuve de consentement, avec contrôles automatiques
create or replace function deposer_lead(
  p_offre uuid, p_nom text, p_prenom text, p_telephone text, p_email text,
  p_departement text, p_source text, p_collecte_le timestamptz,
  p_texte_consentement text, p_url_collecte text, p_ip inet, p_partenaires text[]
) returns jsonb language plpgsql security definer as $$
declare
  v_org uuid := mon_organisation();
  v_offre offres%rowtype;
  v_tel text := regexp_replace(coalesce(p_telephone,''), '[^0-9+]', '', 'g');
  v_motif text;
  v_note numeric := 10;
  v_id uuid;
  v_jours integer;
begin
  perform _exiger_validee();
  select * into v_offre from offres where id = p_offre and fournisseur_id = v_org;
  if not found then raise exception 'Offre introuvable pour ce fournisseur'; end if;
  select doublon_jours into v_jours from reglages;

  if coalesce(trim(p_texte_consentement),'') = '' or coalesce(trim(p_url_collecte),'') = '' then
    v_motif := 'Preuve de consentement absente';
  elsif v_tel !~ '^(\+33|0033|0)[1-9][0-9]{8}$' then
    v_motif := 'Téléphone invalide';
  elsif p_departement is null or p_departement = '' then
    v_motif := 'Département manquant';
  elsif array_length(v_offre.departements,1) is not null and not (p_departement = any(v_offre.departements)) then
    v_motif := 'Hors zone de l''offre';
  elsif exists (select 1 from leads where telephone = v_tel and metier = v_offre.metier
                and created_at > now() - make_interval(days => v_jours)) then
    v_motif := 'Doublon';
  end if;

  if p_email is null or p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then v_note := v_note - 2; end if;
  if coalesce(p_nom,'') = '' then v_note := v_note - 1; end if;
  if p_collecte_le < now() - interval '30 days' then v_note := v_note - 3; end if;

  insert into leads (offre_id, fournisseur_id, nom, prenom, telephone, email, departement, metier,
                     source, collecte_le, note_qualite, statut, motif_rejet, mis_en_vente_le)
  values (p_offre, v_org, p_nom, p_prenom, v_tel, p_email, p_departement, v_offre.metier,
          p_source, p_collecte_le, v_note,
          case when v_motif is null then 'en_vente'::lead_status else 'rejete'::lead_status end, v_motif,
          case when v_motif is null then now() end)
  returning id into v_id;

  if v_motif is null then
    insert into preuves_consentement (lead_id, texte_affiche, url_collecte, adresse_ip, partenaires_nommes, recueilli_le, empreinte)
    values (v_id, p_texte_consentement, p_url_collecte, p_ip, coalesce(p_partenaires,'{}'), p_collecte_le,
            encode(digest(p_texte_consentement || p_url_collecte || v_tel || p_collecte_le::text, 'sha256'), 'hex'));
  end if;
  return jsonb_build_object('lead_id', v_id, 'statut', case when v_motif is null then 'en_vente' else 'rejete' end, 'motif', v_motif);
end $$;

-- Achat interne (utilisé par l'achat direct et les ordres permanents)
create or replace function _acheter(p_lead uuid, p_acheteur uuid) returns uuid language plpgsql security definer as $$
declare
  v_lead leads%rowtype;
  v_prix numeric;
  v_comm numeric;
  v_pct numeric;
  v_delai integer;
  v_vente uuid;
begin
  select * into v_lead from leads where id = p_lead for update;
  if not found or v_lead.statut <> 'en_vente' then raise exception 'Lead indisponible'; end if;
  if v_lead.fournisseur_id = p_acheteur then raise exception 'Un fournisseur ne peut pas acheter ses propres leads'; end if;
  v_prix := prix_courant(p_lead);
  select commission_pct, delai_contestation_h into v_pct, v_delai from reglages;
  v_comm := round(v_prix * v_pct / 100.0, 2);

  update portefeuilles set solde = solde - v_prix where organisation_id = p_acheteur and solde >= v_prix;
  if not found then raise exception 'Solde insuffisant'; end if;
  insert into mouvements (organisation_id, montant, type, reference) values (p_acheteur, -v_prix, 'achat', p_lead::text);

  insert into ventes (lead_id, acheteur_id, prix, commission, prix_fournisseur, contestable_jusqu_au)
  values (p_lead, p_acheteur, v_prix, v_comm, v_prix - v_comm, now() + make_interval(hours => v_delai))
  returning id into v_vente;
  update leads set statut = 'vendu' where id = p_lead;
  return v_vente;
end $$;

create or replace function acheter_lead(p_lead uuid) returns uuid language plpgsql security definer as $$
begin
  if not exists (select 1 from organisations where id = mon_organisation() and type = 'acheteur') then
    raise exception 'Réservé aux acheteurs';
  end if;
  return _acheter(p_lead, mon_organisation());
end $$;

create or replace function contester_vente(p_vente uuid, p_motif text, p_pieces jsonb default '[]') returns uuid
language plpgsql security definer as $$
declare v ventes%rowtype; v_id uuid;
begin
  select * into v from ventes where id = p_vente and acheteur_id = mon_organisation() for update;
  if not found then raise exception 'Vente introuvable'; end if;
  if v.statut <> 'vendu' or now() > v.contestable_jusqu_au then raise exception 'Délai de contestation dépassé'; end if;
  insert into litiges (vente_id, motif, pieces) values (p_vente, p_motif, p_pieces) returning id into v_id;
  update ventes set statut = 'en_litige' where id = p_vente;
  update leads set statut = 'en_litige' where id = v.lead_id;
  return v_id;
end $$;

create or replace function trancher_litige(p_litige uuid, p_accepte boolean) returns void
language plpgsql security definer as $$
declare l litiges%rowtype; v ventes%rowtype;
begin
  if not est_operateur() then raise exception 'Réservé à l''opérateur'; end if;
  select * into l from litiges where id = p_litige and statut = 'ouvert' for update;
  if not found then raise exception 'Litige introuvable ou déjà tranché'; end if;
  select * into v from ventes where id = l.vente_id for update;
  if p_accepte then
    update portefeuilles set solde = solde + v.prix where organisation_id = v.acheteur_id;
    insert into mouvements (organisation_id, montant, type, reference) values (v.acheteur_id, v.prix, 'remboursement', v.id::text);
    update ventes set statut = 'rembourse' where id = v.id;
    update leads set statut = 'rejete', motif_rejet = 'Litige accepté : ' || l.motif where id = v.lead_id;
    update litiges set statut = 'accepte', decision_le = now() where id = p_litige;
  else
    update ventes set statut = 'vendu', contestable_jusqu_au = now() where id = v.id;
    update leads set statut = 'vendu' where id = v.lead_id;
    update litiges set statut = 'rejete', decision_le = now() where id = p_litige;
  end if;
end $$;

-- À appeler toutes les heures (pg_cron) : paie les fournisseurs après le délai de contestation
create or replace function comptabiliser_ventes() returns integer language plpgsql security definer as $$
declare v ventes%rowtype; n integer := 0;
begin
  for v in select * from ventes where statut = 'vendu' and contestable_jusqu_au < now() for update skip locked loop
    insert into portefeuilles (organisation_id, solde)
      select fournisseur_id, v.prix_fournisseur from leads where id = v.lead_id
      on conflict (organisation_id) do update set solde = portefeuilles.solde + excluded.solde;
    insert into mouvements (organisation_id, montant, type, reference)
      select fournisseur_id, v.prix_fournisseur, 'vente', v.id::text from leads where id = v.lead_id;
    update ventes set statut = 'comptabilise' where id = v.id;
    update leads set statut = 'comptabilise' where id = v.lead_id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- À appeler toutes les minutes : exécute les ordres permanents
create or replace function executer_ordres_permanents() returns integer language plpgsql security definer as $$
declare o ordres_permanents%rowtype; l record; n integer := 0; v_prix numeric;
begin
  for o in select * from ordres_permanents where actif and budget > 0 loop
    for l in select id from leads
             where statut = 'en_vente' and metier = o.metier and fournisseur_id <> o.acheteur_id
               and (cardinality(o.departements) = 0 or departement = any(o.departements))
             order by mis_en_vente_le loop
      v_prix := prix_courant(l.id);
      exit when v_prix is null;
      continue when v_prix > o.prix_max;
      exit when v_prix > (select budget from ordres_permanents where id = o.id);
      begin
        perform _acheter(l.id, o.acheteur_id);
        update ordres_permanents set budget = budget - v_prix where id = o.id;
        n := n + 1;
      exception when others then
        exit when sqlerrm = 'Solde insuffisant';
      end;
    end loop;
  end loop;
  return n;
end $$;

-- Crédit du portefeuille (V1 : par l'opérateur ; plus tard : prestataire de paiement)
create or replace function crediter_portefeuille(p_org uuid, p_montant numeric, p_reference text default null) returns void
language plpgsql security definer as $$
begin
  if not est_operateur() then raise exception 'Réservé à l''opérateur'; end if;
  if p_montant <= 0 then raise exception 'Montant invalide'; end if;
  insert into portefeuilles (organisation_id, solde) values (p_org, p_montant)
    on conflict (organisation_id) do update set solde = portefeuilles.solde + excluded.solde;
  insert into mouvements (organisation_id, montant, type, reference) values (p_org, p_montant, 'recharge', p_reference);
end $$;

-- Catalogue : données non personnelles des leads en vente
create or replace view catalogue as
  select l.id, l.metier, l.departement, l.source, l.collecte_le, l.note_qualite,
         o.canaux, o.exclusif, o.prix_depart, o.prix_plancher, o.baisse_horaire_pct,
         prix_courant(l.id) as prix, l.fournisseur_id
  from leads l join offres o on o.id = l.offre_id
  where l.statut = 'en_vente';

-- Droits complémentaires
create policy operateur_lit_organisations on organisations for select using (est_operateur() or id = mon_organisation());
create policy operateur_lit_leads on leads for select using (est_operateur());
create policy operateur_lit_litiges on litiges for select using (est_operateur() or
  exists (select 1 from ventes v where v.id = litiges.vente_id and v.acheteur_id = mon_organisation()));
create policy operateur_lit_ventes on ventes for select using (est_operateur() or
  exists (select 1 from leads l where l.id = ventes.lead_id and l.fournisseur_id = mon_organisation()));
alter table reglages enable row level security;
create policy reglages_lecture on reglages for select using (true);
alter table organisations enable row level security;
alter table utilisateurs enable row level security;
create policy utilisateur_propre on utilisateurs for select using (id = auth.uid());

create policy operateur_lit_offres on offres for select using (est_operateur());
create policy operateur_lit_mouvements on mouvements for select using (est_operateur());
create policy operateur_lit_commandes on commandes for select using (est_operateur());
create policy operateur_lit_ordres on ordres_permanents for select using (est_operateur());

grant select on catalogue to authenticated;
grant execute on function deposer_lead, acheter_lead, contester_vente, trancher_litige, crediter_portefeuille to authenticated;
revoke execute on function _acheter, comptabiliser_ventes, executer_ordres_permanents from public, authenticated;

-- Inscription : crée l'organisation (en attente de validation par l'opérateur), l'utilisateur et le portefeuille
create or replace function inscrire(p_type org_type, p_raison_sociale text, p_siret text default null) returns uuid
language plpgsql security definer as $$
declare v_org uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  if p_type = 'operateur' then raise exception 'Type interdit'; end if;
  if exists (select 1 from utilisateurs where id = auth.uid()) then raise exception 'Déjà inscrit'; end if;
  insert into organisations (type, raison_sociale, siret) values (p_type, p_raison_sociale, p_siret) returning id into v_org;
  insert into utilisateurs (id, organisation_id) values (auth.uid(), v_org);
  insert into portefeuilles (organisation_id) values (v_org);
  return v_org;
end $$;

create or replace function valider_organisation(p_org uuid, p_validee boolean) returns void
language plpgsql security definer as $$
begin
  if not est_operateur() then raise exception 'Réservé à l''opérateur'; end if;
  update organisations set validee = p_validee where id = p_org;
end $$;

create or replace function _exiger_validee() returns void language plpgsql security definer as $$
begin
  if not exists (select 1 from organisations where id = mon_organisation() and validee) then
    raise exception 'Compte en attente de validation';
  end if;
end $$;

-- Les achats et dépôts exigent un compte validé
create or replace function acheter_lead(p_lead uuid) returns uuid language plpgsql security definer as $$
begin
  perform _exiger_validee();
  if not exists (select 1 from organisations where id = mon_organisation() and type = 'acheteur') then
    raise exception 'Réservé aux acheteurs';
  end if;
  return _acheter(p_lead, mon_organisation());
end $$;

create policy operateur_lit_portefeuilles on portefeuilles for select using (est_operateur());
grant execute on function inscrire, valider_organisation to authenticated;
revoke execute on function _exiger_validee from public, authenticated;
