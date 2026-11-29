create or replace function public.clavis_create_invite(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(coalesce(p_email, '')));
begin
  -- Check the current database role for the authenticated user, not a possibly stale JWT app_metadata claim.
  if not exists (
    select 1
    from auth.users as actor
    where actor.id = auth.uid()
      and actor.raw_app_meta_data ->> 'clavis_role' = 'owner'
  ) then
    raise exception 'Somente o proprietário pode liberar novos acessos.';
  end if;

  if normalized_email = ''
     or length(normalized_email) > 254
     or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$' then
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
