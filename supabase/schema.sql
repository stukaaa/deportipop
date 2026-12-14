-- ============================================================================
-- DEPORTIVO BAND WEBSITE — SUPABASE DATABASE & STORAGE SETUP (FASE 1)
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor -> New query
-- Script ini aman dijalankan ulang (idempotent).
-- ============================================================================

-- 1. TABEL RELEASES (Rilisan Album / EP / Single / Demo)
create table if not exists public.releases (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  year text not null default '',
  type text not null default 'Single',
  cover_url text not null default '',
  links jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. TABEL TRACKS (Daftar Lagu per Rilisan)
create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  title text not null,
  audio_url text not null default '',
  bandcamp_id text not null default '',
  external_url text not null default '',
  track_order integer not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists idx_tracks_release_id
  on public.tracks (release_id, track_order);

-- 3. TABEL SHOWS (Jadwal Manggung / Live)
create table if not exists public.shows (
  id uuid primary key default gen_random_uuid(),
  show_date date not null,
  city text not null,
  event text not null,
  venue text not null default '',
  ticket_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_shows_date
  on public.shows (show_date asc);

-- 4. TABEL SHOP_ITEMS (Merchandise & Rilisan Fisik)
create table if not exists public.shop_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Merch',
  price text not null default '',
  description text not null default '',
  image_url text not null default '',
  buy_url text not null default '',
  buy_label text not null default 'Order',
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. TRIGGER OTOMATIS UNTUK KOLOM updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_releases_updated_at on public.releases;
create trigger trg_releases_updated_at
  before update on public.releases
  for each row
  execute function public.set_updated_at();

drop trigger if exists trg_shows_updated_at on public.shows;
create trigger trg_shows_updated_at
  before update on public.shows
  for each row
  execute function public.set_updated_at();

drop trigger if exists trg_shop_items_updated_at on public.shop_items;
create trigger trg_shop_items_updated_at
  before update on public.shop_items
  for each row
  execute function public.set_updated_at();

-- 6. HAK AKSES ROLE & ROW LEVEL SECURITY (RLS)
-- Pengunjung (anon) hanya boleh BACA; Admin yang login (authenticated) boleh CRUD penuh.
grant select on public.releases, public.tracks, public.shows, public.shop_items to anon;
revoke insert, update, delete on public.releases, public.tracks, public.shows, public.shop_items from anon;
grant select, insert, update, delete on public.releases, public.tracks, public.shows, public.shop_items to authenticated;

alter table public.releases enable row level security;
alter table public.tracks enable row level security;
alter table public.shows enable row level security;
alter table public.shop_items enable row level security;

-- Policies: public.releases
drop policy if exists "Public can read releases" on public.releases;
create policy "Public can read releases"
  on public.releases
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated can insert releases" on public.releases;
create policy "Authenticated can insert releases"
  on public.releases
  for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update releases" on public.releases;
create policy "Authenticated can update releases"
  on public.releases
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete releases" on public.releases;
create policy "Authenticated can delete releases"
  on public.releases
  for delete
  to authenticated
  using (true);

-- Policies: public.tracks
drop policy if exists "Public can read tracks" on public.tracks;
create policy "Public can read tracks"
  on public.tracks
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated can insert tracks" on public.tracks;
create policy "Authenticated can insert tracks"
  on public.tracks
  for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update tracks" on public.tracks;
create policy "Authenticated can update tracks"
  on public.tracks
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete tracks" on public.tracks;
create policy "Authenticated can delete tracks"
  on public.tracks
  for delete
  to authenticated
  using (true);

-- Policies: public.shows
drop policy if exists "Public can read shows" on public.shows;
create policy "Public can read shows"
  on public.shows
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated can insert shows" on public.shows;
create policy "Authenticated can insert shows"
  on public.shows
  for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update shows" on public.shows;
create policy "Authenticated can update shows"
  on public.shows
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete shows" on public.shows;
create policy "Authenticated can delete shows"
  on public.shows
  for delete
  to authenticated
  using (true);

-- Policies: public.shop_items
drop policy if exists "Public can read shop_items" on public.shop_items;
create policy "Public can read shop_items"
  on public.shop_items
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated can insert shop_items" on public.shop_items;
create policy "Authenticated can insert shop_items"
  on public.shop_items
  for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update shop_items" on public.shop_items;
create policy "Authenticated can update shop_items"
  on public.shop_items
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete shop_items" on public.shop_items;
create policy "Authenticated can delete shop_items"
  on public.shop_items
  for delete
  to authenticated
  using (true);

-- 7. STORAGE BUCKET 'media' (Untuk Cover Album, Audio MP3, dan Foto Merch)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  15728640,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'audio/mpeg',
    'audio/mp3'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read media bucket" on storage.objects;
create policy "Public can read media bucket"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "Authenticated can upload to media bucket" on storage.objects;
create policy "Authenticated can upload to media bucket"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'media');

drop policy if exists "Authenticated can update media bucket" on storage.objects;
create policy "Authenticated can update media bucket"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'media')
  with check (bucket_id = 'media');

drop policy if exists "Authenticated can delete from media bucket" on storage.objects;
create policy "Authenticated can delete from media bucket"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'media');

-- 8. DATA AWAL (SEED) SESUAI ISI WEBSITE SEKARANG (script.js)
insert into public.releases (id, title, year, type, cover_url, links, sort_order)
values
  (
    '11111111-1111-4111-8111-111111111101',
    'Cosmos EP',
    '2026',
    'EP',
    'assets/img/cosmos.jpg',
    '[{"label":"YouTube Music","url":"https://bit.ly/DeportivoCosmosEP"},{"label":"Bandcamp","url":"https://deportipop.bandcamp.com/music"}]'::jsonb,
    1
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Limits From Above (Demo)',
    '2026',
    'Demo',
    '',
    '[{"label":"Bandcamp","url":"https://deportipop.bandcamp.com/track/limits-from-above-demo"}]'::jsonb,
    2
  )
on conflict (id) do nothing;

insert into public.tracks (id, release_id, title, audio_url, bandcamp_id, external_url, track_order)
values
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    'Limits From Above',
    'audio/limits-from-above.mp3',
    '',
    'https://deportipop.bandcamp.com/track/01-limits-from-above',
    1
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111101',
    'Happy Thoughts',
    'audio/happythoughts.mp3',
    '',
    'https://deportipop.bandcamp.com/track/02-happy-thoughts',
    2
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111101',
    'Perfect Cosmos',
    'audio/perfectcosmos.mp3',
    '',
    'https://deportipop.bandcamp.com/track/03-perfect-cosmos',
    3
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    '11111111-1111-4111-8111-111111111101',
    'Bloom (hidden track)',
    'audio/bloom.mp3',
    '',
    '',
    4
  ),
  (
    '22222222-2222-4222-8222-222222222205',
    '11111111-1111-4111-8111-111111111101',
    'Faithless',
    'audio/faithless.mp3',
    '',
    'https://deportipop.bandcamp.com/track/04-faithless',
    5
  )
on conflict (id) do nothing;

insert into public.shows (id, show_date, city, event, venue, ticket_url)
values
  (
    '33333333-3333-4333-8333-333333333301',
    '2026-12-19',
    'Jakarta',
    'Jakarta Popfest - Christmas Party 2026',
    'Kios Ojo Keos',
    'https://www.instagram.com/p/Dgtw9biJLiJ/'
  )
on conflict (id) do nothing;
