-- Fotos de las fichas (cambio add-profile-photo-and-sport-theme).
-- Bucket PRIVADO: nadie lee ni lista fotos directamente. Cada usuario anónimo tiene una
-- sola foto en <auth.uid()>/photo.jpg. La ficha web la obtiene con un link firmado de
-- corta duración que crea la Edge Function `card` (service_role).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-photos', 'card-photos', false, 307200, array['image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- El dueño solo puede operar sobre su propia foto: <uid>/photo.jpg.
create policy "card-photos: dueño lee su foto"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'card-photos' and name = (select auth.uid())::text || '/photo.jpg');

create policy "card-photos: dueño sube su foto"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'card-photos' and name = (select auth.uid())::text || '/photo.jpg');

create policy "card-photos: dueño reemplaza su foto"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'card-photos' and name = (select auth.uid())::text || '/photo.jpg')
  with check (bucket_id = 'card-photos' and name = (select auth.uid())::text || '/photo.jpg');

create policy "card-photos: dueño borra su foto"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'card-photos' and name = (select auth.uid())::text || '/photo.jpg');

-- get_public_card devuelve además el dueño, para que la Edge Function firme la foto.
-- Solo la puede ejecutar service_role: el id del dueño nunca sale del servidor.
drop function public.get_public_card(text);

create function public.get_public_card(p_card_id text)
returns table (payload jsonb, updated_at timestamptz, owner uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select c.payload, c.updated_at, c.owner
  from public.public_cards c
  where c.card_id = p_card_id
    and c.revoked_at is null;
$$;

revoke all on function public.get_public_card(text) from public, anon, authenticated;
grant execute on function public.get_public_card(text) to service_role;
