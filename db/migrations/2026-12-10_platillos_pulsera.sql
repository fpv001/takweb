-- Platillos en la pulsera (/tip/<liga> sin dock): el huésped califica lo que le trajo el mesero.
-- Aditivo: no toca las funciones del dock. Si el código se publica antes que esto, la pulsera
-- simplemente no muestra platillos (la RPC falla y el front cae a lista vacía).
-- El colaborador no tiene sucursal: se muestran los platillos activos de todo el negocio.

-- 1. Menú público de la pulsera de un colaborador.
create or replace function public.get_platillos_colaborador(p_link text)
returns table (id uuid, nombre text, descripcion text, foto_path text)
language sql stable security definer set search_path = '' as $$
  select pl.id, pl.nombre, pl.descripcion, pl.foto_path
  from public.colaboradores c
  join public.platillos pl on pl.hotel_id = c.hotel_id
  where c.link_unico = p_link and c.activo
    and pl.activo
  order by pl.orden, pl.nombre
  limit 60
$$;
revoke all on function public.get_platillos_colaborador(text) from public;
grant execute on function public.get_platillos_colaborador(text) to anon, authenticated;

-- 2. Guarda las calificaciones de platillos de una reseña recién hecha a ese colaborador.
-- Valida: colaborador activo, reseña suya con menos de 30 min, platillos del negocio, máx. 20, una sola vez.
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
