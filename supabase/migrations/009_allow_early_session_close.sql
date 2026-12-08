-- 009_allow_early_session_close.sql
-- Izinkan pengguna menyelesaikan sesi fokus lebih awal (p_status = 'completed')
-- sebelum jam mulai terjadwal, sementara status 'missed' tetap hanya untuk sesi yang sudah dimulai.

CREATE OR REPLACE FUNCTION public.record_progress(
    p_session_id uuid,
    p_status text,
    p_remaining_after integer,
    p_expected_revision bigint,
    p_handoff_note text DEFAULT NULL,
    p_measured_focus_minutes integer DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    uid uuid;
    current_rev bigint;
    new_rev bigint;
    session_rec record;
    v_handoff_note text;
BEGIN
    uid := auth.uid();
    IF uid IS NULL THEN
        RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'P0001';
    END IF;

    IF p_status IS NULL OR p_status NOT IN ('completed', 'missed') THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Status progres hanya completed atau missed' USING ERRCODE = 'P0003';
    END IF;

    IF p_status = 'missed' AND p_remaining_after IS NOT NULL THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Missed harus memakai sisa null' USING ERRCODE = 'P0003';
    END IF;

    IF p_status = 'completed' AND (p_remaining_after IS NULL OR p_remaining_after < 0) THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Sisa menit harus diisi dan >= 0 untuk completed' USING ERRCODE = 'P0003';
    END IF;

    v_handoff_note := NULLIF(trim(COALESCE(p_handoff_note, '')), '');
    IF v_handoff_note IS NOT NULL AND char_length(v_handoff_note) > 500 THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Catatan lanjut sesi maksimal 500 karakter' USING ERRCODE = 'P0003';
    END IF;

    IF p_measured_focus_minutes IS NOT NULL AND p_measured_focus_minutes < 0 THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Durasi fokus terukur tidak boleh negatif' USING ERRCODE = 'P0003';
    END IF;

    INSERT INTO public.planner_state (user_id, revision)
    VALUES (uid, 0)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT revision INTO current_rev
    FROM public.planner_state
    WHERE user_id = uid
    FOR UPDATE;

    IF current_rev IS DISTINCT FROM p_expected_revision THEN
        RAISE EXCEPTION 'STALE_REVISION' USING ERRCODE = 'P0002';
    END IF;

    SELECT * INTO session_rec
    FROM public.sessions
    WHERE id = p_session_id AND user_id = uid
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'NOT_FOUND: Sesi tidak ditemukan' USING ERRCODE = 'P0004';
    END IF;

    IF session_rec.status <> 'planned' THEN
        RAISE EXCEPTION 'SESSION_ALREADY_CLOSED: Sesi sudah ditutup sebelumnya' USING ERRCODE = 'P0005';
    END IF;

    IF p_status = 'missed' AND session_rec.starts_at > now() THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Sesi masa depan belum dapat ditandai terlewat' USING ERRCODE = 'P0003';
    END IF;

    UPDATE public.sessions
    SET status = p_status,
        remaining_after = CASE WHEN p_status = 'completed' THEN p_remaining_after ELSE NULL END,
        closed_at = now(),
        handoff_note = CASE WHEN p_status = 'completed' THEN v_handoff_note ELSE NULL END,
        measured_focus_minutes = CASE WHEN p_status = 'completed' THEN p_measured_focus_minutes ELSE NULL END
    WHERE id = p_session_id AND user_id = uid;

    IF p_status = 'completed' THEN
        UPDATE public.tasks
        SET remaining_minutes = p_remaining_after
        WHERE id = session_rec.task_id AND user_id = uid;
    END IF;

    UPDATE public.planner_state
    SET revision = revision + 1
    WHERE user_id = uid
    RETURNING revision INTO new_rev;

    RETURN new_rev;
END;
$$;

REVOKE ALL ON FUNCTION public.record_progress(uuid, text, integer, bigint, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_progress(uuid, text, integer, bigint, text, integer) TO authenticated;
