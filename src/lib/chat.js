import { backend } from "./backend.js";

const MESSAGE_COLUMNS =
  "id, book_id, buyer_id, sender_id, sender_name, body, kind, lat, lng, accuracy_m, expires_at, created_at";
const PURCHASE_COLUMNS = "id, book_id, buyer_id, seller_id, amount, status, created_at";

function normalizeMessage(row) {
  return {
    id: row.id,
    bookId: row.book_id,
    buyerId: row.buyer_id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    body: row.body,
    kind: row.kind || "text",
    lat: row.lat == null ? null : Number(row.lat),
    lng: row.lng == null ? null : Number(row.lng),
    accuracy: row.accuracy_m == null ? null : Number(row.accuracy_m),
    expiresAt: row.expires_at || null,
    createdAt: row.created_at,
  };
}

export async function listMessages(bookId) {
  const { data, error } = await backend()
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .eq("book_id", bookId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(describe(error));
  return (data ?? []).map(normalizeMessage);
}

export async function listAllMessages() {
  const { data, error } = await backend()
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .order("created_at", { ascending: true });

  if (error) throw new Error(describe(error));
  return (data ?? []).map(normalizeMessage);
}

export async function sendMessage({ bookId, buyerId, senderName, body }) {
  const { data, error } = await backend()
    .from("messages")
    .insert({ book_id: bookId, buyer_id: buyerId, sender_name: senderName, body })
    .select(MESSAGE_COLUMNS)
    .single();

  if (error) throw new Error(describe(error));
  return normalizeMessage(data);
}

export async function sendLocation({
  bookId,
  buyerId,
  senderName,
  lat,
  lng,
  accuracy,
  expiresAt,
}) {
  const { data, error } = await backend()
    .from("messages")
    .insert({
      book_id: bookId,
      buyer_id: buyerId,
      sender_name: senderName,
      body: "Shared a location",
      kind: "location",
      lat,
      lng,
      accuracy_m: accuracy,
      expires_at: expiresAt,
    })
    .select(MESSAGE_COLUMNS)
    .single();

  if (error) throw new Error(describe(error));
  return normalizeMessage(data);
}

export async function updateLocation(id, { lat, lng, accuracy, expiresAt }) {
  const patch = {};
  if (lat != null) patch.lat = lat;
  if (lng != null) patch.lng = lng;
  if (accuracy != null) patch.accuracy_m = accuracy;
  if (expiresAt !== undefined) patch.expires_at = expiresAt;

  const { error } = await backend().from("messages").update(patch).eq("id", id);
  if (error) throw new Error(describe(error));
}

export async function listPurchases(bookId) {
  const { data, error } = await backend()
    .from("purchases")
    .select(PURCHASE_COLUMNS)
    .eq("book_id", bookId);

  if (error) throw new Error(describe(error));
  return (data ?? []).map((row) => ({
    id: row.id,
    bookId: row.book_id,
    buyerId: row.buyer_id,
    sellerId: row.seller_id,
    amount: Number(row.amount),
    status: row.status,
    createdAt: row.created_at,
  }));
}

export async function requestPurchase({ bookId, sellerId, amount }) {
  const { data, error } = await backend()
    .from("purchases")
    .insert({ book_id: bookId, seller_id: sellerId, amount })
    .select(PURCHASE_COLUMNS)
    .single();

  if (error) {
    // 23505 / WRITE_CONFLICT: this buyer already requested this book.
    if (error.code === "23505" || error.code === "WRITE_CONFLICT") return null;
    throw new Error(describe(error));
  }
  return data;
}

export async function setPurchaseStatus(id, status) {
  const { data, error } = await backend()
    .from("purchases")
    .update({ status })
    .eq("id", id)
    .select(PURCHASE_COLUMNS)
    .single();

  if (error) throw new Error(describe(error));
  return { id: data.id, buyerId: data.buyer_id, status: data.status };
}

function describe(error) {
  if (error?.code === "42501") return "Only the buyer and the seller can see this conversation.";
  if (error?.code === "PGRST205") return "Chat is not set up yet. Try again in a moment.";
  if (error?.status === 0) return "Can't reach the server. Check your connection.";
  return error?.message || "Something went wrong with the conversation.";
}
