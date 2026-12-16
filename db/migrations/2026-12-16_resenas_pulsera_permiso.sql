-- Reseñas por pulsera rechazadas con "permission denied for table colaboradores".
-- Causa: por seguridad se quitó a anon el permiso de leer colaboradores (2026-11-19_colaborador_publico_rpc),
-- pero el primer caso de resenas_insert_huesped valida al colaborador con un select directo a esa tabla,
-- que corre con los permisos de anon. Desde entonces ninguna reseña por pulsera se guardaba (en ningún negocio).
-- Arreglo: validar con una función security definer, igual que ya hacen los casos de dock.
-- La tabla colaboradores sigue cerrada para anon.

begin;

-- Colaborador activo del mismo negocio. Solo responde sí/no; no expone datos.
create or replace function public.colaborador_resena_valido(p_colaborador_id uuid, p_hotel_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.colaboradores c
    where c.id = p_colaborador_id and c.hotel_id = p_hotel_id and c.activo
  )
$$;
revoke all on function public.colaborador_resena_valido(uuid, uuid) from public;
grant execute on function public.colaborador_resena_valido(uuid, uuid) to anon, authenticated;

-- Mismos tres casos que 2026-11-24_resenas_agradecer_dock.sql; solo cambia cómo se valida el primero.
alter policy resenas_insert_huesped on public.resenas
  with check (
    (
      (colaborador_id is not null) and (punto_id is null)
      and public.colaborador_resena_valido(colaborador_id, hotel_id)
    )
    or (
      (colaborador_id is null) and (punto_id is not null) and public.punto_resena_valido(punto_id, hotel_id)
    )
    or (
      (colaborador_id is not null) and (punto_id is not null)
      and public.agradecimiento_dock_valido(punto_id, colaborador_id, hotel_id)
    )
  );

commit;

-- Verificación: el primer caso debe decir colaborador_resena_valido.
--   select pg_get_expr(polwithcheck, polrelid) from pg_policy
--   where polrelid = 'public.resenas'::regclass and polname = 'resenas_insert_huesped';
