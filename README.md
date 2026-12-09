# Leads Marketplace

Place de marché de leads rénovation : des fournisseurs vendent des leads, des entreprises les achètent.
Conception complète : voir le document « Conception - Place de marché de leads rénovation ».

## Structure
- `supabase/migrations/` : schéma Postgres (tables, droits par organisation, journal des preuves en ajout seul)

## Ordre de construction
1. Schéma et droits (ce dépôt, migration 0001)
2. Dépôt de leads et contrôles
3. Catalogue, achat direct, ordre permanent, portefeuille
4. Livraison (webhook, Renova) et contestations
5. Commandes sur offre, sur mesure, abonnement
