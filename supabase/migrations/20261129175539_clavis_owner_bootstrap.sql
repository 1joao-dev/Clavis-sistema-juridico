-- CLAVIS: one-time, invite-only owner bootstrap.
-- Authorization is stored in app_metadata (not user-editable user_metadata).

create table if not exists private.clavis_signup_allowlist (
  email text primary key,
  clavis_role text not null check (clavis_role in ('owner', 'admin', 'lawyer', 'staff', 'viewer')),
  active boolean not null default true,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table private.clavis_signup_allowlist enable row level security;
revoke all on table private.clavis_signup_allowlist from public, anon, authenticated, service_role;

create or replace function private.clavis_before_user_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invited_role text;
begin
  if new.email is null then
    raise exception 'CLAVIS requires an email address.';
  end if;

  select allowlist.clavis_role
    into invited_role
  from private.clavis_signup_allowlist as allowlist
  where lower(allowlist.email) = lower(new.email)
    and allowlist.active = true
    and allowlist.claimed_at is null
  for update;

  if invited_role is null then
    raise exception 'Este e-mail não possui um convite ativo para o CLAVIS.';
  end if;

  if invited_role = 'owner'
     and exists (
       select 1
       from auth.users as existing_user
       where existing_user.raw_app_meta_data ->> 'clavis_role' = 'owner'
     ) then
    raise exception 'O proprietário inicial do CLAVIS já foi cadastrado.';
  end if;

  new.raw_app_meta_data :=
    coalesce(new.raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('clavis_role', invited_role);

  update private.clavis_signup_allowlist
     set claimed_at = now()
   where lower(email) = lower(new.email);

  return new;
end;
$$;

revoke all on function private.clavis_before_user_created() from public, anon, authenticated, service_role;

drop trigger if exists clavis_before_user_created on auth.users;
create trigger clavis_before_user_created
before insert on auth.users
for each row
execute function private.clavis_before_user_created();

insert into private.clavis_signup_allowlist (email, clavis_role, active, claimed_at)
values ('joaovictoroficiall2020@gmail.com', 'owner', true, null)
on conflict (email) do update
set clavis_role = excluded.clavis_role,
    active = true,
    claimed_at = null;
