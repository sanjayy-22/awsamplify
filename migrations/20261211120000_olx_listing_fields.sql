-- OLX-style listing lifecycle and buyer actions.

alter table public.books
  add column category text not null default 'Fiction'
    check (category in ('Fiction', 'Non-fiction', 'Academic', 'Comics', 'Children')),
  add column status text not null default 'active'
    check (status in ('active', 'reserved', 'sold')),
  add column views integer not null default 0,
  add column sold_at timestamptz;

create index books_browse_idx on public.books (status, category, created_at desc);

-- Saved ads, private to each user.
create table public.favourites (
  book_id    bigint not null references public.books(id) on delete cascade,
  user_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (book_id, user_id)
);

alter table public.favourites enable row level security;

create policy "favourites_own" on public.favourites for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, delete on public.favourites to authenticated;

-- Count a view without letting a visitor write to someone else's row.
create or replace function public.record_view(p_book_id bigint)
returns void
language sql
security definer
set search_path = public
as $$
  update public.books set views = views + 1 where id = p_book_id;
$$;

revoke all on function public.record_view(bigint) from public;
grant execute on function public.record_view(bigint) to anon, authenticated;

-- A buyer may withdraw a request they made; the seller may answer it.
create policy "purchases_delete_buyer" on public.purchases for delete
  to authenticated
  using ((select auth.uid()) = buyer_id);

grant delete on public.purchases to authenticated;
