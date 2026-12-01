-- Fase 2: crea el perfil al registrarse un usuario en auth.users.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Backfill de usuarios creados antes del trigger.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;
