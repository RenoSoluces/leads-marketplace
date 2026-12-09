# Leads Marketplace

Place de marché de leads rénovation : des fournisseurs vendent des leads, des entreprises les achètent.
Conception : document « Conception - Place de marché de leads rénovation ».

## Contenu
- `supabase/migrations/0001_schema.sql` : tables et droits par organisation
- `supabase/migrations/0002_logique.sql` : prix dégressif, dépôt avec preuve de consentement et contrôles, achat, contestation, paiement des fournisseurs, ordres permanents, inscription
- `supabase/migrations/0003_taches_planifiees.sql` : tâches pg_cron (ordres permanents, paiements)
- `web/` : application React (acheteur, fournisseur, opérateur)
- `test/sql.test.mjs` : test de la logique SQL (base Postgres embarquée, sans projet Supabase)

## Mise en route
1. Créer un projet Supabase **dédié** (ne pas utiliser la base de Renova), appliquer les trois migrations dans l'ordre.
2. Créer le premier compte, puis le passer en opérateur depuis le SQL editor :
   `insert into organisations(type,raison_sociale,validee) values ('operateur','Opérateur',true)` et rattacher l'utilisateur dans `utilisateurs`.
3. `cd web && cp .env.example .env` (renseigner l'URL et la clé anon), puis `npm install && npm run dev`.

## Tests
`cd test && npm install && node sql.test.mjs`

## Pas encore fait
- Livraison des leads vers les webhooks et Renova (fonction Edge à écrire)
- Recharge du portefeuille par carte (aujourd'hui : l'opérateur crédite)
- Commandes sur mesure, abonnements, rapports
