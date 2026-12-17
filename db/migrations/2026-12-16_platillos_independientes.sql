-- Reseñas de platillos independientes de la reseña del colaborador o del dock.
-- Antes cada calificación colgaba de una reseña (resena_id obligatorio): si la reseña fallaba,
-- los platillos se perdían con ella. Ahora van directo al negocio.
-- Aplicar ANTES de publicar el código que usa guardar_platillos; si no, los platillos no se guardan.
-- Las funciones viejas (calificar_platillos y calificar_platillos_colaborador) se quedan para no romper nada.

begin;

-- 1. La calificación ya no necesita una reseña (las anteriores conservan la suya).
alter table public.calificaciones_platillo alter column resena_id drop not null;

-- 2. Guarda calificaciones de platillos desde una liga pública.
--    p_dock = true: la liga es de un dock (platillos de su sucursal o de todas).
--    p_dock = false: la liga es de la pulsera de un colaborador (requiere platillos_pulsera activo).
--    El colaborador solo sirve para saber de qué negocio es; no se guarda.
--    Freno anti-spam: máx. 20 platillos por envío y 200 calificaciones por negocio cada 10 minutos.
create or replace function public.guardar_platillos(p_link text, p_items jsonb, p_dock boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_hotel uuid;
  v_sucursal uuid;
  v_n integer;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 20 then
    raise exception 'items inválidos';
  end if;

  if p_dock then
    select pr.hotel_id, pr.sucursal_id into v_hotel, v_sucursal
    from public.puntos_resena pr where pr.link_unico = p_link and pr.activo;
    if v_hotel is null then raise exception 'dock no disponible'; end if;
  else
    select c.hotel_id into v_hotel
    from public.colaboradores c
    join public.hotels h on h.id = c.hotel_id
    where c.link_unico = p_link and c.activo
      and coalesce((h.modulos->>'platillos_pulsera')::boolean, false);
    if v_hotel is null then raise exception 'platillos no disponibles'; end if;
  end if;

  if (select count(*) from public.calificaciones_platillo c
      where c.hotel_id = v_hotel and c.created_at > now() - interval '10 minutes') >= 200 then
    raise exception 'demasiadas calificaciones, intenta en unos minutos';
  end if;

  insert into public.calificaciones_platillo (resena_id, platillo_id, hotel_id, estrellas, comentario)
  select distinct on (pl.id) null, pl.id, v_hotel, (i->>'estrellas')::smallint,
         nullif(left(trim(coalesce(i->>'comentario', '')), 500), '')
  from jsonb_array_elements(p_items) i
  join public.platillos pl on pl.id = (i->>'platillo_id')::uuid
  where pl.hotel_id = v_hotel and pl.activo
    and (not p_dock or pl.sucursal_id is null or pl.sucursal_id = v_sucursal)
    and (i->>'estrellas')::smallint between 1 and 5;

  get diagnostics v_n = row_count;
  return v_n;
end
$$;
revoke all on function public.guardar_platillos(text, jsonb, boolean) from public;
grant execute on function public.guardar_platillos(text, jsonb, boolean) to anon, authenticated;

commit;

-- Verificación: debe decir YES (resena_id ya acepta vacío).
--   select is_nullable from information_schema.columns
--   where table_name = 'calificaciones_platillo' and column_name = 'resena_id';
