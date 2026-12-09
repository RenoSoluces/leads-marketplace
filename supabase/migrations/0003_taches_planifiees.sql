-- Tâches planifiées (extension pg_cron, à activer dans Supabase : Database > Extensions)
-- Ordres permanents : chaque minute
select cron.schedule('ordres-permanents', '* * * * *', $$select executer_ordres_permanents()$$);
-- Paiement des fournisseurs après le délai de contestation : chaque heure
select cron.schedule('paiement-fournisseurs', '0 * * * *', $$select comptabiliser_ventes()$$);
