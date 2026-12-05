-- 007_email_reminders.sql
-- Pengingat deadline tugas melalui Email (24/7 via Supabase Edge Functions)

CREATE TABLE IF NOT EXISTS public.email_settings (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    enabled boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_deliveries (
    task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
    deadline_at timestamptz NOT NULL,
    id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    status text NOT NULL DEFAULT 'queued'
        CHECK (status IN ('queued', 'sending', 'accepted', 'failed', 'uncertain', 'skipped')),
    attempt integer NOT NULL DEFAULT 0,
    available_at timestamptz NOT NULL DEFAULT now(),
    lease uuid,
    message_title text,
    accepted_at timestamptz,
    PRIMARY KEY (task_id, deadline_at)
);

CREATE INDEX IF NOT EXISTS idx_email_deliveries_available
    ON public.email_deliveries (available_at)
    WHERE status IN ('queued', 'sending');

ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_deliveries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.email_settings, public.email_deliveries
    FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.email_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_settings, public.email_deliveries TO service_role;

DROP POLICY IF EXISTS email_own_settings_select ON public.email_settings;
CREATE POLICY email_own_settings_select ON public.email_settings
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS email_own_settings_insert ON public.email_settings;
CREATE POLICY email_own_settings_insert ON public.email_settings
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS email_own_settings_update ON public.email_settings;
CREATE POLICY email_own_settings_update ON public.email_settings
    FOR UPDATE TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Hanya jendela 15 menit setelah tanda 24 jam sebelum deadline yang diklaim.
CREATE OR REPLACE FUNCTION public.email_claim_reminders()
RETURNS TABLE (id uuid, lease uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    UPDATE public.email_deliveries d
    SET status = CASE WHEN d.attempt > 0 THEN 'uncertain' ELSE 'skipped' END,
        lease = NULL
    WHERE d.status IN ('queued', 'sending')
        AND d.available_at <= now()
        AND d.deadline_at <= now() + interval '23 hours 45 minutes';

    INSERT INTO public.email_deliveries(task_id, deadline_at)
    SELECT t.id, t.deadline_at
    FROM public.tasks t
    JOIN public.email_settings s ON s.user_id = t.user_id
    JOIN auth.users u ON u.id = t.user_id
    WHERE t.remaining_minutes > 0
        AND s.enabled
        AND u.email IS NOT NULL
        AND length(trim(u.email)) > 0
        AND t.deadline_at <= now() + interval '24 hours'
        AND t.deadline_at > now() + interval '23 hours 45 minutes'
        AND NOT EXISTS (
            SELECT 1 FROM public.email_deliveries d
            WHERE d.task_id = t.id AND d.deadline_at = t.deadline_at
        )
    ORDER BY t.deadline_at, t.id
    LIMIT 100
    ON CONFLICT (task_id, deadline_at) DO NOTHING;

    RETURN QUERY
    WITH due AS (
        SELECT d.id
        FROM public.email_deliveries d
        WHERE d.status IN ('queued', 'sending')
            AND d.available_at <= now()
            AND d.deadline_at > now() + interval '23 hours 45 minutes'
        ORDER BY d.available_at, d.id
        LIMIT 10
        FOR UPDATE SKIP LOCKED
    )
    UPDATE public.email_deliveries d
    SET status = 'sending',
        lease = gen_random_uuid(),
        attempt = d.attempt + 1,
        available_at = now() + interval '2 minutes'
    FROM due
    WHERE d.id = due.id
    RETURNING d.id, d.lease;
END;
$$;

CREATE OR REPLACE FUNCTION public.email_prepare_reminder(p_id uuid, p_lease uuid)
RETURNS TABLE (email text, title text, course text, deadline_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    RETURN QUERY
    UPDATE public.email_deliveries d
    SET message_title = coalesce(d.message_title, t.title)
    FROM public.tasks t
    JOIN public.email_settings s ON s.user_id = t.user_id
    JOIN auth.users u ON u.id = t.user_id
    WHERE d.id = p_id
        AND d.lease = p_lease
        AND d.status = 'sending'
        AND d.available_at > now()
        AND d.attempt <= 4
        AND d.task_id = t.id
        AND d.deadline_at = t.deadline_at
        AND t.remaining_minutes > 0
        AND t.deadline_at <= now() + interval '24 hours'
        AND t.deadline_at > now() + interval '23 hours 45 minutes'
        AND s.enabled
        AND u.email IS NOT NULL
        AND length(trim(u.email)) > 0
    RETURNING u.email::text, d.message_title, t.course, d.deadline_at;

    IF NOT FOUND THEN
        UPDATE public.email_deliveries d
        SET status = CASE WHEN d.attempt <= 1 THEN 'skipped' ELSE 'uncertain' END,
            lease = NULL
        WHERE d.id = p_id AND d.lease = p_lease AND d.status = 'sending';
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.email_finish_reminder(p_id uuid, p_lease uuid, p_outcome text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
    UPDATE public.email_deliveries
    SET status = CASE
            WHEN p_outcome = 'retry' THEN
                CASE WHEN attempt < 4 THEN 'queued' ELSE 'uncertain' END
            ELSE p_outcome
        END,
        lease = NULL,
        available_at = now() + interval '1 minute',
        accepted_at = CASE WHEN p_outcome = 'accepted' THEN now() ELSE NULL END
    WHERE id = p_id
        AND lease = p_lease
        AND status = 'sending'
        AND p_outcome IN ('accepted', 'retry', 'failed', 'uncertain');
$$;

REVOKE EXECUTE ON FUNCTION
    public.email_claim_reminders(),
    public.email_prepare_reminder(uuid, uuid),
    public.email_finish_reminder(uuid, uuid, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.email_claim_reminders(),
    public.email_prepare_reminder(uuid, uuid),
    public.email_finish_reminder(uuid, uuid, text)
TO service_role;
