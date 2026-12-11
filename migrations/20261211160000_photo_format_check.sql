-- Only a real image data URL may be stored as a book photo, so a caller that
-- bypasses the form cannot park arbitrary text, SVG or files in the column.
alter table public.books
  add constraint books_photo_is_image
  check (
    photo is null
    or (
      char_length(photo) <= 400000
      and photo ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'
    )
  );
