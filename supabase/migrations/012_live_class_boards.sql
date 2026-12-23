-- 012_live_class_boards.sql
-- Link tugas sekelas real-time (publik dibaca via kode pendek, dikelola pemilik/komting).

create table if not exists public.class_boards (
  code text primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  class_name text not null,
  owner_name text not null default '',
  tasks_json jsonb not null default '[]'::jsonb,
  member_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_boards_code_format check (code ~ '^[A-Z0-9-]{4,24}$'),
  constraint class_boards_name_length check (char_length(trim(class_name)) between 1 and 60),
  constraint class_boards_tasks_is_array check (jsonb_typeof(tasks_json) = 'array'),
  constraint class_boards_member_count_positive check (member_count >= 1)
);

create index if not exists idx_class_boards_owner
  on public.class_boards (owner_id, updated_at desc);

alter table public.class_boards enable row level security;

drop policy if exists "class_boards_public_read" on public.class_boards;
create policy "class_boards_public_read"
  on public.class_boards
  for select
  to anon, authenticated
  using (true);

drop policy if exists "class_boards_owner_insert" on public.class_boards;
create policy "class_boards_owner_insert"
  on public.class_boards
  for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "class_boards_owner_update" on public.class_boards;
create policy "class_boards_owner_update"
  on public.class_boards
  for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "class_boards_owner_delete" on public.class_boards;
create policy "class_boards_owner_delete"
  on public.class_boards
  for delete
  to authenticated
  using (auth.uid() = owner_id);

grant select on public.class_boards to anon, authenticated;
grant insert, update, delete on public.class_boards to authenticated;

create or replace function public.increment_class_board_member(p_code text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.class_boards
  set member_count = member_count + 1
  where code = upper(trim(p_code))
  returning member_count into v_count;
  return coalesce(v_count, 0);
end;
$$;

grant execute on function public.increment_class_board_member(text) to anon, authenticated;

-- Aktifkan Realtime agar perubahan tugas dari Komting langsung muncul di layar teman sekelas
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'class_boards'
    ) then
      alter publication supabase_realtime add table public.class_boards;
    end if;
  end if;
end
$$;
