create extension if not exists pgcrypto;

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  cpf text,
  rg text,
  email text,
  phone text,
  birth_date date,
  occupation text,
  address jsonb not null default '{}'::jsonb,
  notes text,
  onedrive_folder_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists clients_owner_created_idx on public.clients(owner_id, created_at desc);

create table if not exists public.attendances (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  title text not null,
  area text not null default 'Cível',
  case_type text,
  urgency text not null default 'normal' check (urgency in ('baixa','normal','alta','urgente')),
  status text not null default 'novo' check (status in ('novo','em_andamento','aguardando','concluido','arquivado')),
  meeting_date timestamptz,
  client_statement text,
  case_summary text,
  desired_outcome text,
  next_step text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists attendances_owner_created_idx on public.attendances(owner_id, created_at desc);
create index if not exists attendances_client_idx on public.attendances(client_id, created_at desc);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  mime_type text,
  size_bytes bigint,
  onedrive_item_id text not null,
  web_url text,
  created_at timestamptz not null default now()
);
create index if not exists documents_client_created_idx on public.documents(client_id, created_at desc);

create table if not exists public.microsoft_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  token_cache_encrypted text not null,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists clients_set_updated_at on public.clients;
create trigger clients_set_updated_at before update on public.clients for each row execute procedure public.set_updated_at();
drop trigger if exists attendances_set_updated_at on public.attendances;
create trigger attendances_set_updated_at before update on public.attendances for each row execute procedure public.set_updated_at();
drop trigger if exists microsoft_connections_set_updated_at on public.microsoft_connections;
create trigger microsoft_connections_set_updated_at before update on public.microsoft_connections for each row execute procedure public.set_updated_at();

alter table public.clients enable row level security;
alter table public.attendances enable row level security;
alter table public.documents enable row level security;
alter table public.microsoft_connections enable row level security;

drop policy if exists "clients_select_own" on public.clients;
create policy "clients_select_own" on public.clients for select using (auth.uid() = owner_id);
drop policy if exists "clients_insert_own" on public.clients;
create policy "clients_insert_own" on public.clients for insert with check (auth.uid() = owner_id);
drop policy if exists "clients_update_own" on public.clients;
create policy "clients_update_own" on public.clients for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "clients_delete_own" on public.clients;
create policy "clients_delete_own" on public.clients for delete using (auth.uid() = owner_id);

drop policy if exists "attendances_select_own" on public.attendances;
create policy "attendances_select_own" on public.attendances for select using (auth.uid() = owner_id);
drop policy if exists "attendances_insert_own" on public.attendances;
create policy "attendances_insert_own" on public.attendances for insert with check (
  auth.uid() = owner_id and exists (select 1 from public.clients c where c.id = client_id and c.owner_id = auth.uid())
);
drop policy if exists "attendances_update_own" on public.attendances;
create policy "attendances_update_own" on public.attendances for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "attendances_delete_own" on public.attendances;
create policy "attendances_delete_own" on public.attendances for delete using (auth.uid() = owner_id);

drop policy if exists "documents_select_own" on public.documents;
create policy "documents_select_own" on public.documents for select using (auth.uid() = owner_id);
drop policy if exists "documents_insert_own" on public.documents;
create policy "documents_insert_own" on public.documents for insert with check (
  auth.uid() = owner_id and exists (select 1 from public.clients c where c.id = client_id and c.owner_id = auth.uid())
);
drop policy if exists "documents_delete_own" on public.documents;
create policy "documents_delete_own" on public.documents for delete using (auth.uid() = owner_id);

drop policy if exists "microsoft_connections_select_own" on public.microsoft_connections;
create policy "microsoft_connections_select_own" on public.microsoft_connections for select using (auth.uid() = user_id);
drop policy if exists "microsoft_connections_insert_own" on public.microsoft_connections;
create policy "microsoft_connections_insert_own" on public.microsoft_connections for insert with check (auth.uid() = user_id);
drop policy if exists "microsoft_connections_update_own" on public.microsoft_connections;
create policy "microsoft_connections_update_own" on public.microsoft_connections for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "microsoft_connections_delete_own" on public.microsoft_connections;
create policy "microsoft_connections_delete_own" on public.microsoft_connections for delete using (auth.uid() = user_id);