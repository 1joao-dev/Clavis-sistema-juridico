-- CLAVIS: agenda, deadlines, hearings and tasks, isolated per user.
create table if not exists public.agenda_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  process_id uuid references public.tracked_processes(id) on delete set null,
  title text not null check (length(trim(title)) between 2 and 180),
  description text,
  category text not null default 'task'
    check (category in ('deadline','hearing','meeting','task','other')),
  priority text not null default 'normal'
    check (priority in ('low','normal','high','urgent')),
  status text not null default 'pending'
    check (status in ('pending','completed','cancelled')),
  scheduled_at timestamptz not null,
  ends_at timestamptz,
  reminder_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= scheduled_at)
);

create index if not exists agenda_items_owner_schedule_idx
  on public.agenda_items(owner_id, scheduled_at asc)
  where status = 'pending';
create index if not exists agenda_items_client_idx
  on public.agenda_items(client_id, scheduled_at desc);
create index if not exists agenda_items_process_idx
  on public.agenda_items(process_id, scheduled_at desc);
create index if not exists agenda_items_reminder_idx
  on public.agenda_items(owner_id, reminder_at)
  where status = 'pending' and reminder_at is not null;

alter table public.agenda_items enable row level security;

drop policy if exists agenda_items_select_own on public.agenda_items;
create policy agenda_items_select_own on public.agenda_items
  for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists agenda_items_insert_own on public.agenda_items;
create policy agenda_items_insert_own on public.agenda_items
  for insert to authenticated with check (
    (select auth.uid()) = owner_id
    and (
      client_id is null
      or exists (
        select 1 from public.clients c
        where c.id = client_id and c.owner_id = (select auth.uid())
      )
    )
    and (
      process_id is null
      or exists (
        select 1 from public.tracked_processes p
        where p.id = process_id and p.owner_id = (select auth.uid())
      )
    )
  );

drop policy if exists agenda_items_update_own on public.agenda_items;
create policy agenda_items_update_own on public.agenda_items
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
    and (
      process_id is null
      or exists (
        select 1 from public.tracked_processes p
        where p.id = process_id and p.owner_id = (select auth.uid())
      )
    )
  );

drop policy if exists agenda_items_delete_own on public.agenda_items;
create policy agenda_items_delete_own on public.agenda_items
  for delete to authenticated using ((select auth.uid()) = owner_id);

revoke all on table public.agenda_items from public, anon, authenticated;
grant select, insert, update, delete on table public.agenda_items to authenticated;
grant all on table public.agenda_items to service_role;

drop trigger if exists agenda_items_set_updated_at on public.agenda_items;
create trigger agenda_items_set_updated_at
  before update on public.agenda_items
  for each row execute function public.set_updated_at();

drop trigger if exists agenda_items_audit_event on public.agenda_items;
create trigger agenda_items_audit_event
  after insert or update or delete on public.agenda_items
  for each row execute function private.capture_audit_event();
