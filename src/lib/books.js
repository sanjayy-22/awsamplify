import { backend } from "./backend.js";

const COLUMNS =
  "id, owner_id, seller_name, title, author, price, condition, category, status, views, location, description, photo, created_at";

function normalize(row) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    seller: row.seller_name,
    title: row.title,
    author: row.author,
    price: Number(row.price),
    condition: row.condition,
    category: row.category,
    status: row.status,
    views: Number(row.views ?? 0),
    location: row.location || "",
    description: row.description || "",
    photo: row.photo || "",
    createdAt: row.created_at,
  };
}

export async function listBooks() {
  const { data, error } = await backend()
    .from("books")
    .select(COLUMNS)
    .order("created_at", { ascending: false });

  if (error) throw new Error(describeError(error));
  return (data ?? []).map(normalize);
}

export async function createBook(fields, sellerName) {
  const { data, error } = await backend()
    .from("books")
    .insert({
      seller_name: sellerName,
      title: fields.title,
      author: fields.author,
      price: fields.price,
      condition: fields.condition,
      category: fields.category,
      location: fields.location || null,
      description: fields.description || null,
      photo: fields.photo || null,
    })
    .select(COLUMNS)
    .single();

  if (error) throw new Error(describeError(error));
  return normalize(data);
}

export async function deleteBook(id) {
  const { error } = await backend().from("books").delete().eq("id", id);
  if (error) throw new Error(describeError(error));
}

export async function setBookStatus(id, status) {
  const patch = { status };
  if (status === "sold") patch.sold_at = new Date().toISOString();
  if (status === "active") patch.sold_at = null;

  const { data, error } = await backend()
    .from("books")
    .update(patch)
    .eq("id", id)
    .select(COLUMNS)
    .single();

  if (error) throw new Error(describeError(error));
  return normalize(data);
}

export async function updateBookPrice(id, price) {
  const { data, error } = await backend()
    .from("books")
    .update({ price })
    .eq("id", id)
    .select(COLUMNS)
    .single();

  if (error) throw new Error(describeError(error));
  return normalize(data);
}

export async function recordView(id) {
  const { error } = await backend().rpc("record_view", { p_book_id: id });
  if (error) return; // a failed view count must never block the page
}

export async function listFavourites() {
  const { data, error } = await backend()
    .from("favourites")
    .select("book_id, created_at")
    .order("created_at", { ascending: false });

  if (error) throw new Error(describeError(error));
  return (data ?? []).map((row) => ({ bookId: row.book_id, createdAt: row.created_at }));
}

export async function setFavourite(bookId, on) {
  const client = backend();
  const { error } = on
    ? await client.from("favourites").insert({ book_id: bookId })
    : await client.from("favourites").delete().eq("book_id", bookId);

  if (error) {
    if (error.code === "23505" || error.code === "WRITE_CONFLICT") return;
    throw new Error(describeError(error));
  }
}

function describeError(error) {
  if (error?.code === "42501" || error?.code === "WRITE_CONFLICT") {
    return "You can only change listings that you posted.";
  }
  if (error?.code === "PGRST205") {
    return "The listings table is not ready yet. Try again in a moment.";
  }
  if (error?.status === 0) {
    return "Can't reach the server. Check your connection.";
  }
  if (error?.code === "23514") {
    return "Check the title, price and condition values.";
  }
  return error?.message || "Something went wrong with the listing.";
}
