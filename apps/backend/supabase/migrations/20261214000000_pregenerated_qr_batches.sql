-- QRs pre-generados en lotes, panel /admin delegado (private.admin_users) y ciclo de vida
-- unclaimed -> active -> revoked (cambio pregenerated-qr-pwa).

-- ---------------------------------------------------------------------------
-- 1. Evolución de public.public_cards
-- ---------------------------------------------------------------------------
drop trigger if exists public_cards_guard on public.public_cards;
drop index if exists public.public_cards_one_active_per_owner;

drop policy if exists "dueño lee su ficha" on public.public_cards;
drop policy if exists "dueño crea su ficha activa" on public.public_cards;
drop policy if exists "dueño actualiza su ficha activa" on public.public_cards;
drop policy if exists "dueño borra sus fichas" on public.public_cards;

drop function if exists public.publish_card(text, jsonb);
drop function if exists public.rotate_card(text, jsonb);
drop function if exists public.delete_my_cards();
drop function if exists public.get_public_card(text);
drop function if exists public.public_cards_guard();

alter table public.public_cards
  drop constraint if exists public_cards_payload_only_when_active;

alter table public.public_cards
  alter column owner drop not null,
  alter column owner drop default;

alter table public.public_cards
  add column status text not null default 'unclaimed',
  add column batch text,
  add column created_at timestamptz not null default now(),
  add column claimed_at timestamptz,
  add column consent_version integer,
  add column consent_accepted_at timestamptz;

-- Backfill de filas existentes (si las hubiera en producción).
update public.public_cards
set
  status = case when revoked_at is null then 'active' else 'revoked' end,
  claimed_at = coalesce(claimed_at, updated_at),
  consent_version = case
    when revoked_at is null then coalesce(consent_version, 1)
    else consent_version
  end,
  consent_accepted_at = case
    when revoked_at is null then coalesce(consent_accepted_at, updated_at)
    else consent_accepted_at
  end;

alter table public.public_cards
  add constraint public_cards_status_valid
    check (status in ('unclaimed', 'active', 'revoked')),
  add constraint public_cards_batch_format
    check (batch is null or batch ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  add constraint public_cards_state_invariants check (
    (
      status = 'unclaimed'
      and owner is null
      and payload is null
      and claimed_at is null
      and revoked_at is null
      and consent_version is null
      and consent_accepted_at is null
    )
    or (
      status = 'active'
      and owner is not null
      and payload is not null
      and claimed_at is not null
      and revoked_at is null
      and consent_version is not null
      and consent_version >= 1
      and consent_accepted_at is not null
    )
    or (
      status = 'revoked'
      and payload is null
      and revoked_at is not null
    )
  );

-- Un solo sticker activo por cuenta.
create unique index public_cards_one_active_per_owner
  on public.public_cards (owner)
  where status = 'active';

create index public_cards_batch_idx
  on public.public_cards (batch)
  where batch is not null;

-- Invariantes de transición: card_id no cambia; owner no cambia una vez asignado (solo se
-- desvincula, a null, en un QR revocado por borrado total);
-- un QR revocado nunca vuelve a activarse ni a quedar sin activar.
create function public.public_cards_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.card_id is distinct from old.card_id then
      raise exception 'card_id no se puede modificar' using errcode = '42501';
    end if;
    if old.owner is not null and new.owner is distinct from old.owner
      and not (new.owner is null and new.status = 'revoked') then
      raise exception 'owner no se puede modificar' using errcode = '42501';
    end if;
    if old.status = 'revoked' and new.status <> 'revoked' then
      raise exception 'un QR revocado no se puede reactivar' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger public_cards_guard
  before insert or update on public.public_cards
  for each row execute function public.public_cards_guard();

revoke all on function public.public_cards_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. RLS: los titulares solo leen sus filas; toda mutación pasa por RPCs controladas
-- ---------------------------------------------------------------------------
revoke all on table public.public_cards from public, anon, authenticated;
grant select on table public.public_cards to authenticated;

create policy "dueño lee sus fichas"
  on public.public_cards for select
  to authenticated
  using (owner = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. Operadores autorizados para /admin (esquema private: inaccesible desde la API)
-- ---------------------------------------------------------------------------
create table private.admin_users (
  email text primary key
    constraint admin_users_email_normalized check (email = lower(btrim(email)) and email <> ''),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. RPCs del titular (authenticated)
-- ---------------------------------------------------------------------------

-- Reclama y activa un QR pre-generado en estado unclaimed.
create function public.claim_card(
  p_card_id text,
  p_payload jsonb,
  p_consent_version integer
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_status text;
  v_updated_at timestamptz;
begin
  if v_uid is null then
    raise exception 'autenticacion requerida' using errcode = '42501';
  end if;
  if p_consent_version is null or p_consent_version < 1 then
    raise exception 'consentimiento requerido' using errcode = '22023';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'payload invalido' using errcode = '22023';
  end if;

  select c.status
    into v_status
    from public.public_cards c
    where c.card_id = p_card_id
    for update;

  if not found or v_status <> 'unclaimed' then
    raise exception 'qr no disponible para activar' using errcode = 'P0002';
  end if;

  update public.public_cards
    set owner = v_uid,
        status = 'active',
        payload = p_payload,
        claimed_at = now(),
        consent_version = p_consent_version,
        consent_accepted_at = now()
    where card_id = p_card_id
    returning updated_at into v_updated_at;

  return v_updated_at;
end;
$$;

-- Edita la ficha del QR activo del titular autenticado.
create function public.update_my_card(p_payload jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_updated_at timestamptz;
begin
  if v_uid is null then
    raise exception 'autenticacion requerida' using errcode = '42501';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'payload invalido' using errcode = '22023';
  end if;

  update public.public_cards
    set payload = p_payload
    where owner = v_uid
      and status = 'active'
    returning updated_at into v_updated_at;

  if not found then
    raise exception 'no tenes un qr activo' using errcode = 'P0002';
  end if;

  return v_updated_at;
end;
$$;

-- Reemplaza el sticker activo del titular por un QR unclaimed nuevo conservando ficha y consentimiento.
create function public.replace_card(p_new_card_id text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_old_id text;
  v_payload jsonb;
  v_consent_version integer;
  v_consent_accepted_at timestamptz;
  v_target_status text;
  v_updated_at timestamptz;
begin
  if v_uid is null then
    raise exception 'autenticacion requerida' using errcode = '42501';
  end if;

  select c.card_id, c.payload, c.consent_version, c.consent_accepted_at
    into v_old_id, v_payload, v_consent_version, v_consent_accepted_at
    from public.public_cards c
    where c.owner = v_uid
      and c.status = 'active'
    for update;

  if not found then
    raise exception 'no tenes un qr activo para reemplazar' using errcode = 'P0002';
  end if;

  if p_new_card_id = v_old_id then
    raise exception 'el nuevo qr debe ser distinto al actual' using errcode = '22023';
  end if;

  select c.status
    into v_target_status
    from public.public_cards c
    where c.card_id = p_new_card_id
    for update;

  if not found or v_target_status <> 'unclaimed' then
    raise exception 'qr no disponible para reemplazo' using errcode = 'P0002';
  end if;

  update public.public_cards
    set status = 'revoked',
        revoked_at = now(),
        payload = null
    where card_id = v_old_id;

  update public.public_cards
    set owner = v_uid,
        status = 'active',
        payload = v_payload,
        claimed_at = now(),
        consent_version = v_consent_version,
        consent_accepted_at = v_consent_accepted_at
    where card_id = p_new_card_id
    returning updated_at into v_updated_at;

  return v_updated_at;
end;
$$;

-- Borrado total del titular: limpia payload, revoca permanentemente su QR activo y desvincula
-- de la cuenta todos sus QRs (también los revocados antes por un reemplazo).
create function public.delete_my_card()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_had_active boolean;
begin
  if v_uid is null then
    raise exception 'autenticacion requerida' using errcode = '42501';
  end if;

  update public.public_cards
    set status = 'revoked',
        revoked_at = now(),
        payload = null
    where owner = v_uid
      and status = 'active';
  v_had_active := found;

  update public.public_cards
    set owner = null,
        claimed_at = null,
        consent_version = null,
        consent_accepted_at = null
    where owner = v_uid;

  return v_had_active;
end;
$$;

-- Compatibilidad con la app Android retirada: sus fichas pertenecen a sesiones anónimas que no
-- pueden entrar a /mi-ficha. Conservan solo editar y borrar lo ya publicado; no crean QRs.
create function public.publish_card(p_card_id text, p_payload jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_updated_at timestamptz;
begin
  if v_uid is null then
    raise exception 'autenticacion requerida' using errcode = '42501';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'payload invalido' using errcode = '22023';
  end if;

  update public.public_cards
    set payload = p_payload
    where card_id = p_card_id
      and owner = v_uid
      and status = 'active'
      and batch is null
    returning updated_at into v_updated_at;

  if not found then
    raise exception 'ficha no disponible' using errcode = 'P0002';
  end if;

  return v_updated_at;
end;
$$;

create function public.delete_my_cards()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  select count(*)
    into v_count
    from public.public_cards c
    where c.owner = (select auth.uid());
  perform public.delete_my_card();
  return v_count;
end;
$$;

revoke all on function public.claim_card(text, jsonb, integer) from public, anon;
revoke all on function public.update_my_card(jsonb) from public, anon;
revoke all on function public.replace_card(text) from public, anon;
revoke all on function public.delete_my_card() from public, anon;
revoke all on function public.publish_card(text, jsonb) from public, anon;
revoke all on function public.delete_my_cards() from public, anon;

grant execute on function public.claim_card(text, jsonb, integer) to authenticated;
grant execute on function public.update_my_card(jsonb) to authenticated;
grant execute on function public.replace_card(text) to authenticated;
grant execute on function public.delete_my_card() to authenticated;
grant execute on function public.publish_card(text, jsonb) to authenticated;
grant execute on function public.delete_my_cards() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. RPCs de lectura pública y administración de lotes (solo service_role)
-- ---------------------------------------------------------------------------

-- Lectura pública: devuelve unclaimed o active; inexistente y revoked devuelven 0 filas.
create function public.get_public_card(p_card_id text)
returns table (status text, payload jsonb, updated_at timestamptz, owner uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select c.status, c.payload, c.updated_at, c.owner
  from public.public_cards c
  where c.card_id = p_card_id
    and c.status in ('unclaimed', 'active');
$$;

-- Verifica si un email está autorizado como operador de /admin.
create function public.is_admin_email(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.admin_users a
    where a.email = lower(btrim(p_email))
  );
$$;

-- Crea un lote de QRs pre-generados en estado unclaimed de forma atómica.
create function public.create_qr_batch(p_batch text, p_card_ids text[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch text := lower(btrim(coalesce(p_batch, '')));
  v_count integer := coalesce(array_length(p_card_ids, 1), 0);
  v_inserted integer;
begin
  if v_batch !~ '^[a-z0-9][a-z0-9_-]{0,63}$' then
    raise exception 'nombre de lote invalido' using errcode = '22023';
  end if;
  if v_count < 1 or v_count > 200 then
    raise exception 'cantidad de lote fuera de rango (1..200)' using errcode = '22023';
  end if;
  -- Serializa los pedidos con el mismo nombre: el segundo espera y ve el lote ya creado.
  perform pg_advisory_xact_lock(hashtextextended(v_batch, 0));
  if exists (select 1 from public.public_cards c where c.batch = v_batch) then
    raise exception 'ya existe un lote con ese nombre' using errcode = '23505';
  end if;

  insert into public.public_cards (card_id, status, batch)
  select id, 'unclaimed', v_batch
  from unnest(p_card_ids) as id;

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

-- Lista los lotes con contadores agregados (sin datos médicos ni emails).
create function public.list_qr_batches()
returns table (
  batch text,
  created_at timestamptz,
  total bigint,
  unclaimed bigint,
  active bigint,
  revoked bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.batch,
    min(c.created_at) as created_at,
    count(*) as total,
    count(*) filter (where c.status = 'unclaimed') as unclaimed,
    count(*) filter (where c.status = 'active') as active,
    count(*) filter (where c.status = 'revoked') as revoked
  from public.public_cards c
  where c.batch is not null
  group by c.batch
  order by min(c.created_at) desc, c.batch asc;
$$;

-- Devuelve los card_id y estado de un lote para re-descargar el .zip de imprenta (sin datos médicos).
create function public.get_batch_cards(p_batch text)
returns table (card_id text, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.card_id, c.status
  from public.public_cards c
  where c.batch = lower(btrim(p_batch))
  order by c.created_at asc, c.card_id asc;
$$;

revoke all on function public.get_public_card(text) from public, anon, authenticated;
revoke all on function public.is_admin_email(text) from public, anon, authenticated;
revoke all on function public.create_qr_batch(text, text[]) from public, anon, authenticated;
revoke all on function public.list_qr_batches() from public, anon, authenticated;
revoke all on function public.get_batch_cards(text) from public, anon, authenticated;

grant execute on function public.get_public_card(text) to service_role;
grant execute on function public.is_admin_email(text) to service_role;
grant execute on function public.create_qr_batch(text, text[]) to service_role;
grant execute on function public.list_qr_batches() to service_role;
grant execute on function public.get_batch_cards(text) to service_role;
