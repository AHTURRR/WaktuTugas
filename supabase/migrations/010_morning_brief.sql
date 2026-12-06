-- 010_morning_brief.sql
-- Ringkasan Pagi (Morning Brief) otomatis setiap hari pukul 07:00 WIB (00:00 UTC)

ALTER TABLE public.email_settings
    ADD COLUMN IF NOT EXISTS morning_brief_enabled boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.morning_brief_deliveries (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    brief_date date NOT NULL,
    channel text NOT NULL CHECK (channel IN ('email', 'whatsapp')),
    status text NOT NULL CHECK (status IN ('accepted', 'failed', 'skipped')),
    sent_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, brief_date, channel)
);

ALTER TABLE public.morning_brief_deliveries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.morning_brief_deliveries FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.morning_brief_deliveries TO service_role;

CREATE OR REPLACE FUNCTION public.morning_brief_recipients()
RETURNS TABLE (
    user_id uuid,
    email text,
    email_enabled boolean,
    phone text,
    whatsapp_enabled boolean
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        u.id AS user_id,
        u.email::text AS email,
        COALESCE(es.enabled AND es.morning_brief_enabled, false) AS email_enabled,
        ws.phone AS phone,
        COALESCE(ws.enabled AND ws.verified_at IS NOT NULL, false) AS whatsapp_enabled
    FROM auth.users u
    LEFT JOIN public.email_settings es ON es.user_id = u.id
    LEFT JOIN public.whatsapp_settings ws ON ws.user_id = u.id
    WHERE COALESCE(es.enabled AND es.morning_brief_enabled, false)
       OR COALESCE(ws.enabled AND ws.verified_at IS NOT NULL, false);
$$;

REVOKE EXECUTE ON FUNCTION public.morning_brief_recipients()
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.morning_brief_recipients()
    TO service_role;

CREATE OR REPLACE FUNCTION public.dispatch_morning_brief()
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
    WHERE name = 'morning_brief_function_url'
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
        timeout_milliseconds := 15000
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.dispatch_morning_brief()
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_morning_brief()
    TO service_role;

-- Jadwalkan setiap hari pukul 00:00 UTC = 07:00 WIB
DO $$
DECLARE
    v_job_id bigint;
BEGIN
    SELECT jobid INTO v_job_id
    FROM cron.job
    WHERE jobname = 'waktutugas-morning-brief'
    LIMIT 1;

    IF v_job_id IS NOT NULL THEN
        PERFORM cron.unschedule(v_job_id);
    END IF;

    PERFORM cron.schedule(
        'waktutugas-morning-brief',
        '0 0 * * *',
        'SELECT public.dispatch_morning_brief();'
    );
END;
$$;
