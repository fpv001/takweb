-- Colores de la liga con la marca del negocio: fondo y acento (botones, estrellas, montos).
-- Vacío = colores de tak!. Solo aplican con la función "marca" prendida.
-- Aplicar después de 2026-12-17_marca_ligas.sql. Sin esta migración las ligas siguen con los colores de tak!
-- (el admin avisa si el guardado falla).

begin;

alter table public.hotels add column if not exists color_fondo text;
alter table public.hotels add column if not exists color_acento text;

alter table public.hotels drop constraint if exists hotels_color_fondo_hex;
alter table public.hotels add constraint hotels_color_fondo_hex check (color_fondo is null or color_fondo ~ '^#[0-9a-fA-F]{6}$');
alter table public.hotels drop constraint if exists hotels_color_acento_hex;
alter table public.hotels add constraint hotels_color_acento_hex check (color_acento is null or color_acento ~ '^#[0-9a-fA-F]{6}$');

-- Los colores también los cambia solo el equipo de tak!
create or replace function public.proteger_modulos_hotel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.modulos is distinct from old.modulos
      or new.precio_mensual is distinct from old.precio_mensual
      or new.logo_url is distinct from old.logo_url
      or new.color_fondo is distinct from old.color_fondo
      or new.color_acento is distinct from old.color_acento)
     and (select auth.uid()) is not null
     and not exists (select 1 from public.perfiles p
                     where p.id = (select auth.uid()) and p.activo and p.rol = 'atlas_admin') then
    raise exception 'Solo el equipo de tak! puede cambiar las funciones del negocio';
  end if;
  return new;
end
$$;

create or replace function public.get_modulos_publicos(p_hotel_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'colaboradores', coalesce((h.modulos->>'colaboradores')::boolean, true),
    'propinas', coalesce((h.modulos->>'propinas')::boolean, false),
    'resenas_google', coalesce((h.modulos->>'resenas_google')::boolean, true),
    'platillos_pulsera', coalesce((h.modulos->>'platillos_pulsera')::boolean, false),
    'marca', coalesce((h.modulos->>'marca')::boolean, false),
    'logo_url', case when coalesce((h.modulos->>'marca')::boolean, false) then h.logo_url end,
    'color_fondo', case when coalesce((h.modulos->>'marca')::boolean, false) then h.color_fondo end,
    'color_acento', case when coalesce((h.modulos->>'marca')::boolean, false) then h.color_acento end)
  from public.hotels h
  where h.id = p_hotel_id
$$;
revoke all on function public.get_modulos_publicos(uuid) from public;
grant execute on function public.get_modulos_publicos(uuid) to anon, authenticated;

commit;
