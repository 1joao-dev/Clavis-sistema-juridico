-- Allow independent self-registration. The original owner bootstrap protection remains.
create or replace function private.clavis_before_user_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invited_role text;
begin
  if new.email is null or btrim(new.email) = '' then
    raise exception 'CLAVIS requires an email address.';
  end if;

  -- Keep the one-time owner bootstrap guard if the configured owner address is used.
  -- Absence from the allowlist is no longer an error: new users may register themselves.
  select allowlist.clavis_role
    into invited_role
  from private.clavis_signup_allowlist as allowlist
  where lower(allowlist.email) = lower(new.email)
    and allowlist.active = true
    and allowlist.claimed_at is null
  for update;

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
