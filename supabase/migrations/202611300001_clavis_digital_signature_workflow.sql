-- CLAVIS: signature workflow metadata and audit trail.
create table if not exists public.signature_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  source_file_id text not null,
  source_file_name text not null,
  source_file_size bigint not null check (source_file_size between 1 and 104857600),
  source_file_sha256 text not null check (source_file_sha256 ~ '^[a-f0-9]{64}$'),
  method text not null check (method in ('govbr','icp_brasil_a3')),
  status text not null default 'awaiting_signature'
    check (status in ('awaiting_signature','received','validated','rejected','cancelled')),
  signer_name text check (signer_name is null or length(trim(signer_name)) <= 180),
  signed_file_id text,
  signed_file_name text,
  signed_file_size bigint check (signed_file_size is null or signed_file_size between 1 and 104857600),
  signed_file_sha256 text check (signed_file_sha256 is null or signed_file_sha256 ~ '^[a-f0-9]{64}$'),
  signed_at timestamptz,
  validation_result text check (validation_result is null or validation_result in ('valid','invalid','indeterminate')),
  validation_notes text,
  validation_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (signed_file_id is null and signed_file_name is null and signed_file_size is null and signed_file_sha256 is null and signed_at is null)
    or
    (signed_file_id is not null and signed_file_name is not null and signed_file_size is not null and signed_file_sha256 is not null and signed_at is not null)
  ),
  check (status not in ('received','validated','rejected') or signed_file_id is not null),
  check (status <> 'validated' or validation_result = 'valid'),
  check (status <> 'rejected' or validation_result = 'invalid'),
  check (
    (validation_result is null and validation_checked_at is null)
    or
    (validation_result is not null and validation_checked_at is not null)
  )
);

create index if not exists signature_requests_owner_created_idx
  on public.signature_requests(owner_id, created_at desc);
create index if not exists signature_requests_client_created_idx
  on public.signature_requests(client_id, created_at desc);
create index if not exists signature_requests_status_idx
  on public.signature_requests(owner_id, status, created_at desc);

alter table public.signature_requests enable row level security;

drop policy if exists signature_requests_select_own on public.signature_requests;
create policy signature_requests_select_own on public.signature_requests
  for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists signature_requests_insert_own on public.signature_requests;
create policy signature_requests_insert_own on public.signature_requests
  for insert to authenticated with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.clients c
      where c.id = client_id and c.owner_id = (select auth.uid())
    )
  );

drop policy if exists signature_requests_update_own on public.signature_requests;
create policy signature_requests_update_own on public.signature_requests
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.clients c
      where c.id = client_id and c.owner_id = (select auth.uid())
    )
  );

revoke all on table public.signature_requests from public, anon, authenticated;
grant select, insert, update on table public.signature_requests to authenticated;
grant all on table public.signature_requests to service_role;

drop trigger if exists signature_requests_set_updated_at on public.signature_requests;
create trigger signature_requests_set_updated_at
  before update on public.signature_requests
  for each row execute function public.set_updated_at();

drop trigger if exists signature_requests_audit_event on public.signature_requests;
create trigger signature_requests_audit_event
  after insert or update on public.signature_requests
  for each row execute function private.capture_audit_event();
