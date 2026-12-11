-- A seller cannot send a buy request to their own listing.
-- Ownership is per-ad, so the same account may sell one book and buy another,
-- but never buy the one it posted.

drop policy "purchases_insert_buyer" on public.purchases;

create policy "purchases_insert_buyer" on public.purchases for insert
  to authenticated
  with check (
    (select auth.uid()) = buyer_id
    and exists (
      select 1 from public.books b
      where b.id = book_id
        and b.owner_id = seller_id
        and b.owner_id <> (select auth.uid())
    )
  );
