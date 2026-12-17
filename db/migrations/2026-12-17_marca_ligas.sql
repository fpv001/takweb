-- Liga con la marca del negocio (función de pago): la liga de pulseras y docks muestra el logo
-- del negocio arriba, con "by tak!" al lado. Se prende en hotels.modulos->'marca' desde el panel de tak!.
-- Aplicar después de 2026-12-15_modulos_por_negocio.sql. Sin esta migración las ligas siguen con el logo de tak!.

begin;

-- 1. Logo del negocio (URL pública del bucket "logos")
alter table public.hotels add column if not exists logo_url text;

update public.hotels set modulos = coalesce(modulos, '{}'::jsonb) || '{"marca": false}'::jsonb
where not (coalesce(modulos, '{}'::jsonb) ? 'marca');

alter table public.hotels
  alter column modulos set default
  '{"docks": true, "colaboradores": true, "propinas": false, "resenas_google": true, "platillos_pulsera": false, "marca": false}';

-- 2. El logo también lo cambia solo el equipo de tak! (es parte de lo que se cobra)
create or replace function public.proteger_modulos_hotel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.modulos is distinct from old.modulos
      or new.precio_mensual is distinct from old.precio_mensual
      or new.logo_url is distinct from old.logo_url)
     and (select auth.uid()) is not null
     and not exists (select 1 from public.perfiles p
                     where p.id = (select auth.uid()) and p.activo and p.rol = 'atlas_admin') then
    raise exception 'Solo el equipo de tak! puede cambiar las funciones del negocio';
  end if;
  return new;
end
$$;

-- 3. La liga pública recibe el logo solo si la función está prendida
create or replace function public.get_modulos_publicos(p_hotel_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'colaboradores', coalesce((h.modulos->>'colaboradores')::boolean, true),
    'propinas', coalesce((h.modulos->>'propinas')::boolean, false),
    'resenas_google', coalesce((h.modulos->>'resenas_google')::boolean, true),
    'platillos_pulsera', coalesce((h.modulos->>'platillos_pulsera')::boolean, false),
    'marca', coalesce((h.modulos->>'marca')::boolean, false),
    'logo_url', case when coalesce((h.modulos->>'marca')::boolean, false) then h.logo_url end)
  from public.hotels h
  where h.id = p_hotel_id
$$;
revoke all on function public.get_modulos_publicos(uuid) from public;
grant execute on function public.get_modulos_publicos(uuid) to anon, authenticated;

-- 4. Bucket de logos: lectura pública, solo el admin de tak! sube.
--    Nombre: <hotel_id>.<marca de tiempo>.webp (sin carpetas; cada subida es un nombre nuevo)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/webp', 'image/png'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/webp', 'image/png'];

drop policy if exists logos_insert on storage.objects;
drop policy if exists logos_delete on storage.objects;

create policy logos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'logos'
    and position('/' in name) = 0
    and public.es_tak_admin()
    and exists (select 1 from public.hotels h where h.id::text = split_part(name, '.', 1))
  );

create policy logos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and public.es_tak_admin());

commit;

-- Verificación
--   select id, public from storage.buckets where id = 'logos';
--   select public.get_modulos_publicos(id) from public.hotels limit 3;
