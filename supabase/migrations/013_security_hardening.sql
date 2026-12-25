-- 013_security_hardening.sql
-- Hardening forward migration for session_photos (011) and class_boards (012).
-- Idempotent: safe to apply on databases that already ran 001–012.

-- 1. Harden public.session_photos privileges, path validation, and field length bounds
revoke all on public.session_photos from public, anon;
grant select, insert, update, delete on public.session_photos to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'session_photos_session_id_length'
  ) then
    alter table public.session_photos
      add constraint session_photos_session_id_length
      check (char_length(session_id) <= 120);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'session_photos_task_id_length'
  ) then
    alter table public.session_photos
      add constraint session_photos_task_id_length
      check (task_id is null or char_length(task_id) <= 120);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'session_photos_task_title_length'
  ) then
    alter table public.session_photos
      add constraint session_photos_task_title_length
      check (char_length(task_title) <= 200);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'session_photos_storage_path_format'
  ) then
    alter table public.session_photos
      add constraint session_photos_storage_path_format
      check (
        char_length(storage_path) <= 300
        and storage_path !~ '\.\.'
        and storage_path ~ '^[0-9a-fA-F-]{36}/[A-Za-z0-9_-]+/[A-Za-z0-9._-]+$'
      );
  end if;
end
$$;

drop policy if exists "session_photos_insert_own" on public.session_photos;
create policy "session_photos_insert_own"
  on public.session_photos
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and split_part(storage_path, '/', 1) = auth.uid()::text
  );

drop policy if exists "session_photos_update_own" on public.session_photos;
create policy "session_photos_update_own"
  on public.session_photos
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and split_part(storage_path, '/', 1) = auth.uid()::text
  );

-- 2. Harden public.class_boards: omit owner_id from anon SELECT, add size/length bounds, and cap member counter
revoke select on public.class_boards from anon;
grant select (code, class_name, owner_name, tasks_json, member_count, created_at, updated_at)
  on public.class_boards to anon;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'class_boards_owner_name_length'
  ) then
    alter table public.class_boards
      add constraint class_boards_owner_name_length
      check (char_length(owner_name) <= 60);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'class_boards_tasks_count_limit'
  ) then
    alter table public.class_boards
      add constraint class_boards_tasks_count_limit
      check (jsonb_array_length(tasks_json) <= 30);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'class_boards_tasks_size_limit'
  ) then
    alter table public.class_boards
      add constraint class_boards_tasks_size_limit
      check (octet_length(tasks_json::text) <= 65536);
  end if;
end
$$;

create or replace function public.increment_class_board_member(p_code text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_code is null or char_length(trim(p_code)) not between 4 and 24 then
    return 0;
  end if;

  update public.class_boards
  set member_count = least(member_count + 1, 50000)
  where code = upper(trim(p_code))
  returning member_count into v_count;
  return coalesce(v_count, 0);
end;
$$;
