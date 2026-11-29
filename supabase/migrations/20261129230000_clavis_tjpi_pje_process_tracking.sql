-- CLAVIS: user-isolated process registry and movement history for TJPI/PJe.
create table if not exists public.tracked_processes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  case_number text not null check (case_number ~ '^[0-9]{7}-[0-9]{2}[.][0-9]{4}[.][0-9][.][0-9]{2}[.][0-9]{4}$'),
  court text not null default 'TJPI' check (court = 'TJPI'),
  system text not null default 'PJe' check (system = 'PJe'),
  title text,
  notes text,
  status text not null default 'active' check (status in ('active','paused','archived')),
  pje_push_configured boolean not null default false,
  pje_push_configured_at timestamptz,
  last_movement_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, case_number)
);

create index if not exists tracked_processes_owner_created_idx
  on public.tracked_processes(owner_id, created_at desc);
create index if not exists tracked_processes_client_idx
  on public.tracked_processes(client_id, created_at desc);

create table if not exists public.process_movements (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  process_id uuid not null references public.tracked_processes(id) on delete cascade,
  source text not null default 'manual' check (source in ('manual','pje_push_email','official_api')),
  source_event_id text,
  title text not null,
  description text,
  occurred_at timestamptz not null default now(),
  detected_at timestamptz not null default now(),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists process_movements_owner_time_idx
  on public.process_movements(owner_id, occurred_at desc);
create index if not exists process_movements_process_time_idx
  on public.process_movements(process_id, occurred_at desc);
create unique index if not exists process_movements_source_event_unique
  on public.process_movements(process_id, source, source_event_id)
  where source_event_id is not null;

alter table public.tracked_processes enable row level security;
alter table public.process_movements enable row level security;

drop policy if exists tracked_processes_select_own on public.tracked_processes;
create policy tracked_processes_select_own on public.tracked_processes
  for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists tracked_processes_insert_own on public.tracked_processes;
create policy tracked_processes_insert_own on public.tracked_processes
  for insert to authenticated with check (
    (select auth.uid()) = owner_id
    and (
      client_id is null
      or exists (
        select 1 from public.clients c
        where c.id = client_id and c.owner_id = (select auth.uid())
      )
    )
  );

drop policy if exists tracked_processes_update_own on public.tracked_processes;
create policy tracked_processes_update_own on public.tracked_processes
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and (
      client_id is null
      or exists (
        select 1 from public.clients c
        where c.id = client_id and c.owner_id = (select auth.uid())
      )
    )
  );

drop policy if exists tracked_processes_delete_own on public.tracked_processes;
create policy tracked_processes_delete_own on public.tracked_processes
  for delete to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists process_movements_select_own on public.process_movements;
create policy process_movements_select_own on public.process_movements
  for select to authenticated using (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.tracked_processes p
      where p.id = process_id and p.owner_id = (select auth.uid())
    )
  );

drop policy if exists process_movements_insert_own on public.process_movements;
create policy process_movements_insert_own on public.process_movements
  for insert to authenticated with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.tracked_processes p
      where p.id = process_id and p.owner_id = (select auth.uid())
    )
  );

drop policy if exists process_movements_update_own on public.process_movements;
create policy process_movements_update_own on public.process_movements
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.tracked_processes p
      where p.id = process_id and p.owner_id = (select auth.uid())
    )
  );

drop policy if exists process_movements_delete_own on public.process_movements;
create policy process_movements_delete_own on public.process_movements
  for delete to authenticated using ((select auth.uid()) = owner_id);

revoke all on table public.tracked_processes, public.process_movements from public, anon, authenticated;
grant select, insert, update, delete on table public.tracked_processes, public.process_movements to authenticated;
grant all on table public.tracked_processes, public.process_movements to service_role;

create or replace function public.touch_tracked_process_after_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tracked_processes
     set last_movement_at = greatest(coalesce(last_movement_at, new.occurred_at), new.occurred_at),
         updated_at = now()
   where id = new.process_id
     and owner_id = new.owner_id;
  return new;
end;
$$;

revoke all on function public.touch_tracked_process_after_movement() from public, anon, authenticated, service_role;
drop trigger if exists process_movements_touch_process on public.process_movements;
create trigger process_movements_touch_process
  after insert on public.process_movements
  for each row execute function public.touch_tracked_process_after_movement();

drop trigger if exists tracked_processes_set_updated_at on public.tracked_processes;
create trigger tracked_processes_set_updated_at before update on public.tracked_processes
  for each row execute function public.set_updated_at();

drop trigger if exists tracked_processes_audit_event on public.tracked_processes;
create trigger tracked_processes_audit_event after insert or update or delete on public.tracked_processes
  for each row execute function private.capture_audit_event();

drop trigger if exists process_movements_audit_event on public.process_movements;
create trigger process_movements_audit_event after insert or update or delete on public.process_movements
  for each row execute function private.capture_audit_event();
