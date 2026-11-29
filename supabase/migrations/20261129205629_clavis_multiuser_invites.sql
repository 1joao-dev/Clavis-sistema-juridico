-- CLAVIS multi-user invitations: only the authenticated owner may whitelist a new member.
create or replace function public.clavis_create_invite(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(coalesce(p_email, '')));
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'clavis_role', '') <> 'owner' then
    raise exception 'Somente o proprietário pode liberar novos acessos.';
  end if;

  if normalized_email = ''
     or length(normalized_email) > 254
     or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'Informe um e-mail válido.';
  end if;

  if exists (
    select 1 from auth.users as existing_user
    where lower(existing_user.email) = normalized_email
  ) then
    raise exception 'Este e-mail já possui uma conta no CLAVIS.';
  end if;

  insert into private.clavis_signup_allowlist (email, clavis_role, active, claimed_at)
  values (normalized_email, 'staff', true, null)
  on conflict (email) do update
    set clavis_role = 'staff',
        active = true,
        claimed_at = null;
end;
$$;

revoke all on function public.clavis_create_invite(text) from public, anon, authenticated, service_role;
grant execute on function public.clavis_create_invite(text) to authenticated;

-- The original owner account was confirmed before the role-assignment trigger was installed.
-- Restore the trusted role only for the exact owner email already present in the private allowlist.
update auth.users as existing_user
set raw_app_meta_data = coalesce(existing_user.raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('clavis_role', 'owner'),
    updated_at = now()
where lower(existing_user.email) = 'joaovictoroficiall2020@gmail.com'
  and existing_user.email_confirmed_at is not null
  and exists (
    select 1
    from private.clavis_signup_allowlist as allowlist
    where lower(allowlist.email) = lower(existing_user.email)
      and allowlist.clavis_role = 'owner'
      and allowlist.active = true
  );
