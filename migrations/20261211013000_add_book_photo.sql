-- A compressed photo of the actual copy, stored as a data URL so the static
-- frontend can show it and send it to the model without a file server.
alter table public.books
  add column photo text check (photo is null or char_length(photo) <= 400000);
