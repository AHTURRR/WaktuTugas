-- 006_human_centered_update.sql
-- Pembaruan v2.0 berbasis kebutuhan manusia:
-- 1. Sinkronisasi cloud focus_mode, catatan tugas (notes), dan tautan referensi (reference_url) pada tasks
-- 2. Catatan titik lanjut pasca-sesi (handoff_note) dan durasi fokus terukur (measured_focus_minutes) pada sessions
-- 3. Pembaruan RPC ber-revisi (get_planner_snapshot, save_task, record_progress) yang tetap kompatibel mundur

-- 1. Tambah kolom pada public.tasks
ALTER TABLE public.tasks
    ADD COLUMN IF NOT EXISTS focus_mode text NOT NULL DEFAULT 'standard',
    ADD COLUMN IF NOT EXISTS notes text,
    ADD COLUMN IF NOT EXISTS reference_url text;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'tasks_focus_mode_check' AND conrelid = 'public.tasks'::regclass
    ) THEN
        ALTER TABLE public.tasks
            ADD CONSTRAINT tasks_focus_mode_check
            CHECK (focus_mode IN ('standard', 'deep', 'light'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'tasks_notes_length' AND conrelid = 'public.tasks'::regclass
    ) THEN
        ALTER TABLE public.tasks
            ADD CONSTRAINT tasks_notes_length
            CHECK (notes IS NULL OR char_length(trim(notes)) <= 1000);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'tasks_reference_url_check' AND conrelid = 'public.tasks'::regclass
    ) THEN
        ALTER TABLE public.tasks
            ADD CONSTRAINT tasks_reference_url_check
            CHECK (
                reference_url IS NULL OR (
                    char_length(trim(reference_url)) <= 500
                    AND trim(reference_url) ~* '^https?://'
                )
            );
    END IF;
END $$;

-- 2. Tambah kolom pada public.sessions
ALTER TABLE public.sessions
    ADD COLUMN IF NOT EXISTS handoff_note text,
    ADD COLUMN IF NOT EXISTS measured_focus_minutes integer;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'sessions_handoff_note_length' AND conrelid = 'public.sessions'::regclass
    ) THEN
        ALTER TABLE public.sessions
            ADD CONSTRAINT sessions_handoff_note_length
            CHECK (handoff_note IS NULL OR char_length(trim(handoff_note)) <= 500);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'sessions_measured_focus_check' AND conrelid = 'public.sessions'::regclass
    ) THEN
        ALTER TABLE public.sessions
            ADD CONSTRAINT sessions_measured_focus_check
            CHECK (measured_focus_minutes IS NULL OR measured_focus_minutes >= 0);
    END IF;
END $$;

-- 3. Perbarui get_planner_snapshot agar menyertakan kolom konteks & fokus terukur
CREATE OR REPLACE FUNCTION public.get_planner_snapshot()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    uid uuid;
    current_rev bigint;
    res jsonb;
BEGIN
    uid := auth.uid();
    IF uid IS NULL THEN
        RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO public.planner_state (user_id, revision)
    VALUES (uid, 0)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT revision INTO current_rev
    FROM public.planner_state
    WHERE user_id = uid
    FOR SHARE;

    SELECT jsonb_build_object(
        'revision', current_rev,
        'tasks', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'id', t.id,
                    'title', t.title,
                    'course', t.course,
                    'deadline_at', t.deadline_at,
                    'remaining_minutes', t.remaining_minutes,
                    'created_at', t.created_at,
                    'focus_mode', t.focus_mode,
                    'notes', t.notes,
                    'reference_url', t.reference_url,
                    'subtasks', COALESCE((
                        SELECT jsonb_agg(
                            jsonb_build_object(
                                'id', st.id,
                                'task_id', st.task_id,
                                'title', st.title,
                                'is_completed', st.is_completed
                            ) ORDER BY st.created_at ASC, st.id ASC
                        )
                        FROM public.subtasks st
                        WHERE st.user_id = uid AND st.task_id = t.id
                    ), '[]'::jsonb)
                ) ORDER BY t.created_at ASC, t.id ASC
            ) FROM public.tasks t WHERE t.user_id = uid
        ), '[]'::jsonb),
        'time_windows', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'id', w.id,
                    'weekday', w.weekday,
                    'date', w.date,
                    'start_minute', w.start_minute,
                    'end_minute', w.end_minute
                ) ORDER BY w.weekday ASC NULLS LAST, w.date ASC NULLS LAST, w.start_minute ASC, w.id ASC
            ) FROM public.time_windows w WHERE w.user_id = uid
        ), '[]'::jsonb),
        'activities', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'id', a.id,
                    'kind', a.kind,
                    'label', a.label,
                    'weekday', a.weekday,
                    'date', a.date,
                    'start_minute', a.start_minute,
                    'end_minute', a.end_minute
                ) ORDER BY a.weekday ASC NULLS LAST, a.date ASC NULLS LAST, a.start_minute ASC, a.id ASC
            ) FROM public.activities a WHERE a.user_id = uid
        ), '[]'::jsonb),
        'sessions', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'id', s.id,
                    'task_id', s.task_id,
                    'starts_at', s.starts_at,
                    'ends_at', s.ends_at,
                    'status', s.status,
                    'remaining_after', s.remaining_after,
                    'closed_at', s.closed_at,
                    'handoff_note', s.handoff_note,
                    'measured_focus_minutes', s.measured_focus_minutes
                ) ORDER BY s.starts_at ASC, s.id ASC
            ) FROM public.sessions s WHERE s.user_id = uid
        ), '[]'::jsonb)
    ) INTO res;

    RETURN res;
END;
$$;

-- 4. Perbarui save_task dengan parameter opsional ber-default agar kompatibel mundur
DROP FUNCTION IF EXISTS public.save_task(uuid, text, text, timestamptz, integer, bigint);

CREATE OR REPLACE FUNCTION public.save_task(
    p_task_id uuid,
    p_title text,
    p_course text,
    p_deadline_at timestamptz,
    p_remaining_minutes integer,
    p_expected_revision bigint,
    p_focus_mode text DEFAULT 'standard',
    p_notes text DEFAULT NULL,
    p_reference_url text DEFAULT NULL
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
    v_course text;
    v_focus_mode text;
    v_notes text;
    v_reference_url text;
BEGIN
    uid := auth.uid();
    IF uid IS NULL THEN
        RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = 'P0001';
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

    v_course := NULLIF(trim(COALESCE(p_course, '')), '');
    v_focus_mode := COALESCE(NULLIF(trim(COALESCE(p_focus_mode, '')), ''), 'standard');
    v_notes := NULLIF(trim(COALESCE(p_notes, '')), '');
    v_reference_url := NULLIF(trim(COALESCE(p_reference_url, '')), '');

    IF p_title IS NULL OR char_length(trim(p_title)) < 1 OR char_length(trim(p_title)) > 120 THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Judul tugas harus 1-120 karakter' USING ERRCODE = 'P0003';
    END IF;
    IF p_deadline_at IS NULL OR NOT isfinite(p_deadline_at)
        OR (v_course IS NOT NULL AND char_length(v_course) > 100) THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Tenggat atau mata kuliah tidak valid' USING ERRCODE = 'P0003';
    END IF;
    IF v_focus_mode NOT IN ('standard', 'deep', 'light') THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Jenis fokus tidak valid' USING ERRCODE = 'P0003';
    END IF;
    IF v_notes IS NOT NULL AND char_length(v_notes) > 1000 THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Catatan tugas maksimal 1000 karakter' USING ERRCODE = 'P0003';
    END IF;
    IF v_reference_url IS NOT NULL AND (
        char_length(v_reference_url) > 500 OR NOT (v_reference_url ~* '^https?://')
    ) THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Tautan referensi harus diawali http:// atau https:// (maks 500 karakter)' USING ERRCODE = 'P0003';
    END IF;
    IF p_task_id IS NULL AND p_remaining_minutes = 0 THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Tugas baru harus memiliki sisa positif' USING ERRCODE = 'P0003';
    END IF;
    IF p_remaining_minutes IS NULL OR p_remaining_minutes < 0 THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Sisa durasi tidak boleh negatif' USING ERRCODE = 'P0003';
    END IF;

    IF p_task_id IS NULL THEN
        INSERT INTO public.tasks (
            user_id, title, course, deadline_at, remaining_minutes,
            focus_mode, notes, reference_url
        )
        VALUES (
            uid, trim(p_title), v_course, p_deadline_at, p_remaining_minutes,
            v_focus_mode, v_notes, v_reference_url
        );
    ELSE
        UPDATE public.tasks
        SET title = trim(p_title),
            course = v_course,
            deadline_at = p_deadline_at,
            remaining_minutes = p_remaining_minutes,
            focus_mode = v_focus_mode,
            notes = v_notes,
            reference_url = v_reference_url
        WHERE id = p_task_id AND user_id = uid;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'NOT_FOUND: Tugas tidak ditemukan' USING ERRCODE = 'P0004';
        END IF;
    END IF;

    UPDATE public.planner_state
    SET revision = revision + 1
    WHERE user_id = uid
    RETURNING revision INTO new_rev;

    RETURN new_rev;
END;
$$;

-- 5. Perbarui record_progress dengan handoff_note dan measured_focus_minutes opsional
DROP FUNCTION IF EXISTS public.record_progress(uuid, text, integer, bigint);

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

    IF session_rec.starts_at > now() THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Sesi masa depan belum dapat ditutup' USING ERRCODE = 'P0003';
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

-- 6. Izin eksekusi RPC ketat hanya ke authenticated
REVOKE ALL ON FUNCTION public.get_planner_snapshot() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_planner_snapshot() TO authenticated;

REVOKE ALL ON FUNCTION public.save_task(uuid, text, text, timestamptz, integer, bigint, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_task(uuid, text, text, timestamptz, integer, bigint, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.record_progress(uuid, text, integer, bigint, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_progress(uuid, text, integer, bigint, text, integer) TO authenticated;
