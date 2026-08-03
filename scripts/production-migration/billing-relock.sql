-- Emergency/recovery relock. Reuse the exact final corrective migration so
-- the locked privilege state cannot drift between deployment and recovery.
\ir ../../supabase/migrations/202607280002_disable_subscription_and_billing_writes.sql
