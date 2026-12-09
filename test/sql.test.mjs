import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'fs';
import assert from 'assert';

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create extension if not exists pgcrypto;
 create role authenticated; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true),'')::uuid $$;`);
for (const f of ['0001_schema.sql', '0002_logique.sql'])
  await db.exec(fs.readFileSync(`../supabase/migrations/${f}`, 'utf8'));

const as = (u) => db.exec(`select set_config('app.uid','${u}',false)`);
const q = async (sql, p) => (await db.query(sql, p)).rows;
const U = { op: crypto.randomUUID(), f: crypto.randomUUID(), a: crypto.randomUUID(), a2: crypto.randomUUID() };
const O = {};
for (const [k, t] of [['op','operateur'],['f','fournisseur'],['a','acheteur'],['a2','acheteur']]) {
  await db.exec(`insert into auth.users values ('${U[k]}')`);
  O[k] = (await q(`insert into organisations(type,raison_sociale,validee) values ($1,$2,true) returning id`, [t, k]))[0].id;
  await db.exec(`insert into utilisateurs(id,organisation_id) values ('${U[k]}','${O[k]}')`);
  await db.exec(`insert into portefeuilles(organisation_id,solde) values ('${O[k]}',0)`);
}
await as(U.op); await db.exec(`select crediter_portefeuille('${O.a}',100); select crediter_portefeuille('${O.a2}',100)`);
await as(U.f);
const offre = (await q(`insert into offres(fournisseur_id,metier,departements,mode,prix_depart,prix_plancher,baisse_horaire_pct)
  values ($1,'pompe à chaleur','{11,34}','achat_direct',30,15,10) returning id`, [O.f]))[0].id;
const dep = (tel, dept='11', consent="J'accepte d'être rappelé") =>
  q(`select deposer_lead($1,'Dupont','Jean',$2,'j@x.fr',$3,'seo',now(),$4,'https://x.fr/form',null,'{Reno Soluces}') r`, [offre, tel, dept, consent]).then(r => r[0].r);

const ok = await dep('0612345678');            assert.equal(ok.statut, 'en_vente');
assert.equal((await dep('0612345678')).motif, 'Doublon');
assert.equal((await dep('0600000000', '11', '')).motif, 'Preuve de consentement absente');
assert.equal((await dep('12345')).motif, 'Téléphone invalide');
assert.equal((await dep('0611111111', '75')).motif, 'Hors zone de l\'offre');
assert.equal((await q(`select count(*)::int n from preuves_consentement`))[0].n, 1);
await assert.rejects(db.exec(`delete from preuves_consentement`), /ajout seul/);

// prix dégressif : 30 -> -10 %/h de 30 = 3 € par heure, plancher 15
await db.exec(`update leads set mis_en_vente_le = now() - interval '2 hours 10 minutes' where id='${ok.lead_id}'`);
assert.equal(Number((await q(`select prix_courant($1) p`, [ok.lead_id]))[0].p), 24);
await db.exec(`update leads set mis_en_vente_le = now() - interval '30 hours' where id='${ok.lead_id}'`);
assert.equal(Number((await q(`select prix_courant($1) p`, [ok.lead_id]))[0].p), 15);

// achat : débit, commission 10 %, un seul acheteur
await as(U.a);
const vente = (await q(`select acheter_lead($1) v`, [ok.lead_id]))[0].v;
assert.equal(Number((await q(`select solde from portefeuilles where organisation_id=$1`, [O.a]))[0].solde), 85);
await as(U.a2);
await assert.rejects(q(`select acheter_lead($1)`, [ok.lead_id]), /indisponible/);
const v = (await q(`select commission, prix_fournisseur from ventes where id=$1`, [vente]))[0];
assert.equal(Number(v.commission), 1.5); assert.equal(Number(v.prix_fournisseur), 13.5);

// contestation puis remboursement
await as(U.a); const lit = (await q(`select contester_vente($1,'Faux numéro') l`, [vente]))[0].l;
await as(U.op); await db.exec(`select trancher_litige('${lit}', true)`);
assert.equal(Number((await q(`select solde from portefeuilles where organisation_id=$1`, [O.a]))[0].solde), 100);
assert.equal((await q(`select statut from leads where id=$1`, [ok.lead_id]))[0].statut, 'rejete');

// paiement du fournisseur après délai
await as(U.f); const l2 = await dep('0687654321');
await as(U.a); const v2 = (await q(`select acheter_lead($1) v`, [l2.lead_id]))[0].v;
await db.exec(`update ventes set contestable_jusqu_au = now() - interval '1 minute' where id='${v2}'`);
assert.equal((await q(`select comptabiliser_ventes() n`))[0].n, 1);
assert.equal(Number((await q(`select solde from portefeuilles where organisation_id=$1`, [O.f]))[0].solde), 27);

// ordre permanent
await as(U.f); const l3 = await dep('0699999999');
await as(U.a2); await db.exec(`insert into ordres_permanents(acheteur_id,metier,departements,prix_max,budget) values ('${O.a2}','pompe à chaleur','{11}',20,50)`);
assert.equal((await q(`select executer_ordres_permanents() n`))[0].n, 0);   // 30 € > 20 €
await db.exec(`update leads set mis_en_vente_le = now() - interval '4 hours' where id='${l3.lead_id}'`);
assert.equal((await q(`select executer_ordres_permanents() n`))[0].n, 1);   // 30-12 = 18 € <= 20 €
console.log('OK');
