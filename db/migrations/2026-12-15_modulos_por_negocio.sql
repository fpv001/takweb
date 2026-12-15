-- Funciones por negocio que prenden/apagan los fundadores desde el panel de tak! (atlas_admin).
-- Llaves de hotels.modulos:
--   docks              reseñas por dock NFC
--   colaboradores      pulseras con liga por colaborador (antes se llamaba "propinas")
--   propinas           cobro de propina dentro de la liga del colaborador
--   resenas_google     invitar a publicar en Google las reseñas de 4-5 estrellas
--   platillos_pulsera  menú para calificar platillos en la liga del colaborador
-- Aplicar después de 2026-12-10_platillos_pulsera.sql. El front ya entiende el formato viejo,
-- así que el orden código/BD no rompe nada; sin esta migración las ligas quedan sin propinas
-- y sin platillos en pulsera.
-- Al conectar Conekta: la Edge Function que cree propinas debe validar modulos->>'propinas'.

begin;

-- 1. Datos: "propinas" pasaba a significar pulseras. Se conserva como colaboradores y el cobro queda apagado.
update public.hotels
set modulos = coalesce(modulos, '{}'::jsonb)
  || jsonb_build_object(
       'colaboradores', coalesce((modulos->>'propinas')::boolean, true),
       'propinas', false,
       'resenas_google', true,
       'platillos_pulsera', false)
where modulos is null or not (modulos ? 'colaboradores');

alter table public.hotels
  alter column modulos set default
  '{"docks": true, "colaboradores": true, "propinas": false, "resenas_google": true, "platillos_pulsera": false}';

-- 2. Solo atlas_admin cambia módulos y precio (un gerente con UPDATE sobre su negocio no puede autoactivarse funciones).
--    auth.uid() nulo = service role / SQL directo.
create or replace function public.proteger_modulos_hotel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.modulos is distinct from old.modulos or new.precio_mensual is distinct from old.precio_mensual)
     and (select auth.uid()) is not null
     and not exists (select 1 from public.perfiles p
                     where p.id = (select auth.uid()) and p.activo and p.rol = 'atlas_admin') then
    raise exception 'Solo el equipo de tak! puede cambiar las funciones del negocio';
  end if;
  return new;
end
$$;
drop trigger if exists proteger_modulos_hotel on public.hotels;
create trigger proteger_modulos_hotel before update on public.hotels
  for each row execute function public.proteger_modulos_hotel();

-- 3. Lo que la liga pública (pulsera y dock) necesita saber. Solo banderas, nada de precio ni llaves.
create or replace function public.get_modulos_publicos(p_hotel_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'colaboradores', coalesce((h.modulos->>'colaboradores')::boolean, true),
    'propinas', coalesce((h.modulos->>'propinas')::boolean, false),
    'resenas_google', coalesce((h.modulos->>'resenas_google')::boolean, true),
    'platillos_pulsera', coalesce((h.modulos->>'platillos_pulsera')::boolean, false))
  from public.hotels h
  where h.id = p_hotel_id
$$;
revoke all on function public.get_modulos_publicos(uuid) from public;
grant execute on function public.get_modulos_publicos(uuid) to anon, authenticated;

-- 4. Platillos en pulsera: además del front, la BD respeta el toggle.
create or replace function public.get_platillos_colaborador(p_link text)
returns table (id uuid, nombre text, descripcion text, foto_path text)
language sql stable security definer set search_path = '' as $$
  select pl.id, pl.nombre, pl.descripcion, pl.foto_path
  from public.colaboradores c
  join public.hotels h on h.id = c.hotel_id
  join public.platillos pl on pl.hotel_id = c.hotel_id
  where c.link_unico = p_link and c.activo
    and coalesce((h.modulos->>'platillos_pulsera')::boolean, false)
    and pl.activo
  order by pl.orden, pl.nombre
  limit 60
$$;
revoke all on function public.get_platillos_colaborador(text) from public;
grant execute on function public.get_platillos_colaborador(text) to anon, authenticated;

create or replace function public.calificar_platillos_colaborador(p_link text, p_resena_id uuid, p_items jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_colaborador public.colaboradores%rowtype;
  v_n integer;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 20 then
    raise exception 'items inválidos';
  end if;

  select * into v_colaborador from public.colaboradores where link_unico = p_link and activo;
  if not found then raise exception 'colaborador no disponible'; end if;

  if not exists (select 1 from public.hotels h
                 where h.id = v_colaborador.hotel_id and coalesce((h.modulos->>'platillos_pulsera')::boolean, false)) then
    raise exception 'platillos no disponibles';
  end if;

  if not exists (
    select 1 from public.resenas r
    where r.id = p_resena_id and r.colaborador_id = v_colaborador.id and r.created_at > now() - interval '30 minutes'
  ) then raise exception 'reseña no válida'; end if;

  if exists (select 1 from public.calificaciones_platillo c where c.resena_id = p_resena_id) then
    return 0;
  end if;

  insert into public.calificaciones_platillo (resena_id, platillo_id, hotel_id, estrellas, comentario)
  select p_resena_id, pl.id, v_colaborador.hotel_id, (i->>'estrellas')::smallint,
         nullif(left(trim(coalesce(i->>'comentario', '')), 500), '')
  from jsonb_array_elements(p_items) i
  join public.platillos pl on pl.id = (i->>'platillo_id')::uuid
  where pl.hotel_id = v_colaborador.hotel_id and pl.activo
  on conflict (resena_id, platillo_id) do nothing;

  get diagnostics v_n = row_count;
  return v_n;
end
$$;
revoke all on function public.calificar_platillos_colaborador(text, uuid, jsonb) from public;
grant execute on function public.calificar_platillos_colaborador(text, uuid, jsonb) to anon, authenticated;

commit;
