-- 008_reminder_cron.sql
-- Penjadwal otomatis 24/7 menggunakan pg_cron + pg_net + Supabase Vault
-- Memanggil Edge Function send-task-reminders setiap 5 menit.

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.dispatch_task_reminders()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_url text;
    v_secret text;
BEGIN
    SELECT decrypted_secret INTO v_url
    FROM vault.decrypted_secrets
    WHERE name = 'reminder_function_url'
    LIMIT 1;

    SELECT decrypted_secret INTO v_secret
    FROM vault.decrypted_secrets
    WHERE name = 'reminder_cron_secret'
    LIMIT 1;

    IF v_url IS NULL OR v_secret IS NULL THEN
        RETURN;
    END IF;

    PERFORM net.http_post(
        url := v_url,
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'x-reminder-cron-secret', v_secret
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 10000
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.dispatch_task_reminders()
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_task_reminders()
    TO service_role;

DO $$
DECLARE
    v_job_id bigint;
BEGIN
    SELECT jobid INTO v_job_id
    FROM cron.job
    WHERE jobname = 'waktutugas-send-task-reminders'
    LIMIT 1;

    IF v_job_id IS NOT NULL THEN
        PERFORM cron.unschedule(v_job_id);
    END IF;

    PERFORM cron.schedule(
        'waktutugas-send-task-reminders',
        '*/5 * * * *',
        'SELECT public.dispatch_task_reminders();'
    );
END;
$$;
