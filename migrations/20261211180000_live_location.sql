-- Location messages: a point plus an optional live-sharing window.
alter table public.messages
  add column kind text not null default 'text'
    check (kind in ('text', 'location')),
  add column lat double precision,
  add column lng double precision,
  add column accuracy_m double precision,
  add column expires_at timestamptz;

alter table public.messages
  add constraint messages_location_shape check (
    (kind = 'text' and lat is null and lng is null)
    or (
      kind = 'location'
      and lat is not null and lng is not null
      and lat between -90 and 90
      and lng between -180 and 180
    )
  );

-- The sender may keep updating their own location message while it is live.
create policy "messages_update_own_location" on public.messages for update
  to authenticated
  using ((select auth.uid()) = sender_id and kind = 'location')
  with check ((select auth.uid()) = sender_id and kind = 'location');

grant update (lat, lng, accuracy_m, expires_at) on public.messages to authenticated;
