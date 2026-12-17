-- Freno anti-spam de reseñas desde ligas públicas (pulsera y dock).
-- El teléfono ya limita a 1 reseña por hora (localStorage), pero eso se brinca borrando datos o
-- mandando directo a la API. Este límite vive en la base de datos y no se puede brincar:
--   máx. 20 reseñas por colaborador por hora y 40 por dock por hora (reseñas del lugar).
-- Ningún cliente real lo nota; un spammer se topa con pared.
-- Solo aplica a visitantes sin sesión: el panel y las funciones con sesión no se frenan.
-- Las pulseras tak! (sin colaborador ni dock) ya tienen su propia función y no entran aquí.

begin;

-- Para que contar las de la última hora sea instantáneo
create index if not exists resenas_colaborador_created_idx on public.resenas (colaborador_id, created_at desc);
create index if not exists resenas_punto_created_idx on public.resenas (punto_id, created_at desc);

create or replace function public.limitar_resenas_huesped()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null then return new; end if;

  if new.colaborador_id is not null then
    if (select count(*) from public.resenas r
        where r.colaborador_id = new.colaborador_id and r.created_at > now() - interval '1 hour') >= 20 then
      raise exception 'Demasiadas reseñas para esta persona en la última hora. Intenta más tarde.';
    end if;
  elsif new.punto_id is not null then
    if (select count(*) from public.resenas r
        where r.punto_id = new.punto_id and r.colaborador_id is null and r.created_at > now() - interval '1 hour') >= 40 then
      raise exception 'Demasiadas reseñas en este punto en la última hora. Intenta más tarde.';
    end if;
  end if;

  return new;
end
$$;
revoke all on function public.limitar_resenas_huesped() from public;

drop trigger if exists limitar_resenas_huesped on public.resenas;
create trigger limitar_resenas_huesped before insert on public.resenas
  for each row execute function public.limitar_resenas_huesped();

commit;

-- Verificación: debe salir limitar_resenas_huesped.
--   select tgname from pg_trigger where tgrelid = 'public.resenas'::regclass and not tgisinternal;
