-- BookBazaar listings.
-- Everyone can browse; only the signed-in seller can create, edit or remove their own.

create table public.books (
  id          bigint generated always as identity primary key,
  owner_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  seller_name text not null check (char_length(seller_name) between 1 and 80),
  title       text not null check (char_length(title) between 1 and 160),
  author      text not null check (char_length(author) between 1 and 120),
  price       integer not null check (price > 0 and price <= 1000000),
  condition   text not null default 'Good' check (condition in ('Like new', 'Good', 'Well read')),
  location    text check (char_length(location) <= 80),
  description text check (char_length(description) <= 600),
  created_at  timestamptz not null default now()
);

create index books_owner_idx on public.books (owner_id);
create index books_created_idx on public.books (created_at desc);

alter table public.books enable row level security;

-- Browsing is public: signed-out visitors see every listing.
create policy "books_select_all" on public.books for select
  to anon, authenticated using (true);

-- A seller can create only rows they own.
create policy "books_insert_own" on public.books for insert
  to authenticated with check ((select auth.uid()) = owner_id);

-- Only the owner can edit or remove a listing.
create policy "books_update_own" on public.books for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "books_delete_own" on public.books for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select on public.books to anon, authenticated;
grant insert, update, delete on public.books to authenticated;
