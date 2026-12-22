-- 011_session_documentation.sql
-- Foto dokumentasi untuk setiap sesi jadwal + bucket Storage privat per pengguna.

create table if not exists public.session_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id text not null,
  task_id text,
  task_title text not null default '',
  session_starts_at timestamptz,
  storage_path text not null,
  caption text not null default '',
  created_at timestamptz not null default now(),
  constraint session_photos_session_id_nonempty check (char_length(trim(session_id)) > 0),
  constraint session_photos_storage_path_nonempty check (char_length(trim(storage_path)) > 0),
  constraint session_photos_caption_length check (char_length(caption) <= 280)
);

create index if not exists idx_session_photos_user_created
  on public.session_photos (user_id, created_at desc);

create index if not exists idx_session_photos_user_session
  on public.session_photos (user_id, session_id, created_at desc);

alter table public.session_photos enable row level security;

drop policy if exists "session_photos_select_own" on public.session_photos;
create policy "session_photos_select_own"
  on public.session_photos
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "session_photos_insert_own" on public.session_photos;
create policy "session_photos_insert_own"
  on public.session_photos
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "session_photos_update_own" on public.session_photos;
create policy "session_photos_update_own"
  on public.session_photos
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "session_photos_delete_own" on public.session_photos;
create policy "session_photos_delete_own"
  on public.session_photos
  for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.session_photos to authenticated;

-- Bucket Storage privat untuk foto dokumentasi jadwal
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'session-docs',
  'session-docs',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "session_docs_select_own" on storage.objects;
create policy "session_docs_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'session-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "session_docs_insert_own" on storage.objects;
create policy "session_docs_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'session-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "session_docs_delete_own" on storage.objects;
create policy "session_docs_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'session-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
