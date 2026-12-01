-- Fichas públicas de MotoQR.
-- El servidor guarda SOLO la proyección pública que publica la app (los campos que el
-- usuario marcó como públicos). La ficha completa nunca sale del dispositivo.

-- ---------------------------------------------------------------------------
-- Tabla
-- ---------------------------------------------------------------------------
create table public.public_cards (
  -- Identificador opaco del link (22 caracteres base62, generado en el dispositivo).
  card_id text primary key
    constraint public_cards_card_id_format check (card_id ~ '^[0-9A-Za-z]{22}$'),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Proyección pública. Se borra (null) al revocar el link: no se guardan datos que ya no se muestran.
  payload jsonb,
  updated_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint public_cards_payload_only_when_active check ((revoked_at is null) = (payload is not null)),
  constraint public_cards_payload_is_object check (payload is null or jsonb_typeof(payload) = 'object'),
  constraint public_cards_payload_size check (payload is null or octet_length(payload::text) <= 8192)
);

comment on table public.public_cards is
  'Proyección pública de la ficha de emergencia. Solo campos públicos; nunca la ficha completa.';

-- Un solo link activo por usuario.
create unique index public_cards_one_active_per_owner
  on public.public_cards (owner)
  where revoked_at is null;

-- ---------------------------------------------------------------------------
-- Invariantes: el id y el dueño no cambian; updated_at lo pone el servidor.
-- ---------------------------------------------------------------------------
create function public.public_cards_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.card_id is distinct from old.card_id or new.owner is distinct from old.owner then
      raise exception 'card_id y owner no se pueden modificar' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger public_cards_guard
  before insert or update on public.public_cards
  for each row execute function public.public_cards_guard();

-- ---------------------------------------------------------------------------
-- Row Level Security: cada usuario ve y escribe solo su fila. Sin listado público.
-- ---------------------------------------------------------------------------
alter table public.public_cards enable row level security;

revoke all on table public.public_cards from public, anon, authenticated;
grant select, insert, update, delete on table public.public_cards to authenticated;

create policy "dueño lee su ficha"
  on public.public_cards for select
  to authenticated
  using (owner = (select auth.uid()));

create policy "dueño crea su ficha activa"
  on public.public_cards for insert
  to authenticated
  with check (owner = (select auth.uid()) and revoked_at is null);

-- Un link revocado no se puede volver a activar ni editar.
create policy "dueño actualiza su ficha activa"
  on public.public_cards for update
  to authenticated
  using (owner = (select auth.uid()) and revoked_at is null)
  with check (owner = (select auth.uid()));

create policy "dueño borra sus fichas"
  on public.public_cards for delete
  to authenticated
  using (owner = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Operaciones del dueño (security invoker: las políticas RLS de arriba aplican).
-- ---------------------------------------------------------------------------

-- Crea o actualiza la ficha activa del usuario. Devuelve la fecha de actualización.
create function public.publish_card(p_card_id text, p_payload jsonb)
returns timestamptz
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_updated_at timestamptz;
begin
  insert into public.public_cards (card_id, owner, payload)
  values (p_card_id, (select auth.uid()), p_payload)
  on conflict (card_id) do update
    set payload = excluded.payload
  returning updated_at into v_updated_at;

  return v_updated_at;
end;
$$;

-- Revoca el link activo y publica uno nuevo en una sola transacción.
create function public.rotate_card(p_new_card_id text, p_payload jsonb)
returns timestamptz
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.public_cards
    set revoked_at = now(), payload = null
    where owner = (select auth.uid()) and revoked_at is null;

  return public.publish_card(p_new_card_id, p_payload);
end;
$$;

-- Borrado total: elimina todas las fichas (activas y revocadas) del usuario.
create function public.delete_my_cards()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  delete from public.public_cards where owner = (select auth.uid());
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.publish_card(text, jsonb) from public, anon;
revoke all on function public.rotate_card(text, jsonb) from public, anon;
revoke all on function public.delete_my_cards() from public, anon;
grant execute on function public.publish_card(text, jsonb) to authenticated;
grant execute on function public.rotate_card(text, jsonb) to authenticated;
grant execute on function public.delete_my_cards() to authenticated;
revoke all on function public.public_cards_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Lectura pública: solo la Edge Function (service_role) puede llamarla.
-- Inexistente y revocado devuelven lo mismo: ninguna fila.
-- ---------------------------------------------------------------------------
create function public.get_public_card(p_card_id text)
returns table (payload jsonb, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.payload, c.updated_at
  from public.public_cards c
  where c.card_id = p_card_id
    and c.revoked_at is null;
$$;

revoke all on function public.get_public_card(text) from public, anon, authenticated;
grant execute on function public.get_public_card(text) to service_role;

-- ---------------------------------------------------------------------------
-- Rate limiting de la lectura pública (ventana fija por clave = hash de la IP).
-- En un esquema privado: no se expone por la API.
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);

-- Suma un pedido para la clave y devuelve true si sigue dentro del límite.
create function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hits integer;
  v_window interval := make_interval(secs => p_window_seconds);
begin
  insert into private.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set hits = case when r.window_start <= now() - v_window then 1 else r.hits + 1 end,
        window_start = case when r.window_start <= now() - v_window then now() else r.window_start end
  returning hits into v_hits;

  -- Limpieza ocasional de ventanas viejas (aprox. 1 de cada 100 pedidos).
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_hits <= p_limit;
end;
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
