-- A buy request and the conversation around it.
-- A chat thread is (book, buyer): the seller reads every thread on their book,
-- a buyer reads only their own.

create table public.purchases (
  id         bigint generated always as identity primary key,
  book_id    bigint not null references public.books(id) on delete cascade,
  buyer_id   text not null default auth.uid() references auth."user"(id) on delete cascade,
  seller_id  text not null references auth."user"(id) on delete cascade,
  amount     integer not null check (amount > 0),
  status     text not null default 'requested'
             check (status in ('requested', 'accepted', 'declined', 'completed')),
  created_at timestamptz not null default now(),
  unique (book_id, buyer_id)
);

create index purchases_seller_idx on public.purchases (seller_id);
alter table public.purchases enable row level security;

create policy "purchases_select_party" on public.purchases for select
  to authenticated
  using ((select auth.uid()) = buyer_id or (select auth.uid()) = seller_id);

-- The buyer may request, but only for a book they do not own.
create policy "purchases_insert_buyer" on public.purchases for insert
  to authenticated
  with check (
    (select auth.uid()) = buyer_id
    and exists (
      select 1 from public.books b
      where b.id = book_id and b.owner_id = seller_id
    )
  );

create policy "purchases_update_seller" on public.purchases for update
  to authenticated
  using ((select auth.uid()) = seller_id)
  with check ((select auth.uid()) = seller_id);

grant select, insert on public.purchases to authenticated;
grant update (status) on public.purchases to authenticated;

create table public.messages (
  id          bigint generated always as identity primary key,
  book_id     bigint not null references public.books(id) on delete cascade,
  buyer_id    text not null references auth."user"(id) on delete cascade,
  sender_id   text not null default auth.uid() references auth."user"(id) on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 80),
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);

create index messages_thread_idx on public.messages (book_id, buyer_id, created_at);
alter table public.messages enable row level security;

create policy "messages_select_party" on public.messages for select
  to authenticated
  using (
    (select auth.uid()) = buyer_id
    or exists (
      select 1 from public.books b
      where b.id = book_id and b.owner_id = (select auth.uid())
    )
  );

create policy "messages_insert_party" on public.messages for insert
  to authenticated
  with check (
    (select auth.uid()) = sender_id
    and (
      (select auth.uid()) = buyer_id
      or exists (
        select 1 from public.books b
        where b.id = book_id and b.owner_id = (select auth.uid())
      )
    )
  );

grant select, insert on public.messages to authenticated;
