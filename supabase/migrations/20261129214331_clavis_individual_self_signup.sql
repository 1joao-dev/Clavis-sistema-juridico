-- CLAVIS: independent self-service accounts, with user-scoped data and OneDrive.
-- The owner bootstrap allowlist remains for the original owner account. New confirmed
-- signups receive the regular lawyer role automatically; invitations are not required.

create or replace function private.clavis_assign_role_after_confirmation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  assigned_role text;
begin
  if new.email_confirmed_at is null then
    return new;
  end if;

  select allowlist.clavis_role
    into assigned_role
  from private.clavis_signup_allowlist as allowlist
  where lower(allowlist.email) = lower(new.email)
    and allowlist.active = true
    and allowlist.claimed_at is null
  for update;

  if assigned_role is null then
    assigned_role := coalesce(new.raw_app_meta_data ->> 'clavis_role', 'lawyer');
  end if;

  if assigned_role = 'owner'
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
       || jsonb_build_object('clavis_role', assigned_role)
   where id = new.id;

  update private.clavis_signup_allowlist
     set claimed_at = coalesce(claimed_at, now())
   where lower(email) = lower(new.email)
     and active = true
     and claimed_at is null;

  return new;
end;
$$;

drop function if exists public.clavis_create_invite(text);

update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('clavis_role', 'lawyer'),
    updated_at = now()
where email_confirmed_at is not null
  and raw_app_meta_data ->> 'clavis_role' is null;
