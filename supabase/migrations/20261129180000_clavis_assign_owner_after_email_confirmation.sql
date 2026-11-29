-- Assign the trusted application role only after the email is confirmed.
-- This prevents an unverified signup from receiving owner privileges.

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

  return new;
end;
$$;

create or replace function private.clavis_assign_role_after_confirmation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invited_role text;
begin
  if new.email_confirmed_at is null then
    return new;
  end if;

  select allowlist.clavis_role
    into invited_role
  from private.clavis_signup_allowlist as allowlist
  where lower(allowlist.email) = lower(new.email)
    and allowlist.active = true
    and allowlist.claimed_at is null
  for update;

  if invited_role is null then
    return new;
  end if;

  if invited_role = 'owner'
     and exists (
       select 1
       from auth.users as existing_user
       where existing_user.id <> new.id
         and existing_user.raw_app_meta_data ->> 'clavis_role' = 'owner'
     ) then
    raise exception 'O proprietário principal do CLAVIS já está definido.';
  end if;

  update auth.users
     set raw_app_meta_data =
       coalesce(raw_app_meta_data, '{}'::jsonb)
       || jsonb_build_object('clavis_role', invited_role)
   where id = new.id;

  update private.clavis_signup_allowlist
     set claimed_at = now()
   where lower(email) = lower(new.email);

  return new;
end;
$$;

revoke all on function private.clavis_before_user_created() from public, anon, authenticated, service_role;
revoke all on function private.clavis_assign_role_after_confirmation() from public, anon, authenticated, service_role;
grant execute on function private.clavis_before_user_created() to supabase_auth_admin;
grant execute on function private.clavis_assign_role_after_confirmation() to supabase_auth_admin;

drop trigger if exists clavis_before_user_created on auth.users;
create trigger clavis_before_user_created
before insert on auth.users
for each row
execute function private.clavis_before_user_created();

drop trigger if exists clavis_assign_role_after_confirmation on auth.users;
create trigger clavis_assign_role_after_confirmation
after insert or update of email_confirmed_at on auth.users
for each row
execute function private.clavis_assign_role_after_confirmation();
