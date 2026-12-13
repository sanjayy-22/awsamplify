import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatPrice, timeAgo } from "../lib/format.js";
import {
  listAllMessages,
  listPurchases,
  sendLocation,
  sendMessage,
  setPurchaseStatus,
  updateLocation,
} from "../lib/chat.js";

const POLL_MS = 5000;
const SEEN_KEY = "bookbazaar.chatSeen.v1";
const SHARE_MINUTES = 15;
const UPDATE_EVERY_MS = 8000;

function readSeen() {
  try {
    return JSON.parse(window.localStorage.getItem(SEEN_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeSeen(map) {
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function LocationBubble({ message, mine, onStop }) {
  const expires = message.expiresAt ? new Date(message.expiresAt) : null;
  const live = Boolean(expires && expires.getTime() > Date.now());
  const minutes = live ? Math.max(1, Math.ceil((expires.getTime() - Date.now()) / 60000)) : 0;

  return (
    <span className="chat-location">
      <span className="chat-location-head">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="10" r="2.4" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <strong>{live ? "Live location" : "Shared location"}</strong>
      </span>
      <span className="chat-coords">
        {message.lat.toFixed(4)}, {message.lng.toFixed(4)}
        {message.accuracy ? ` \u00B7 \u00B1${Math.round(message.accuracy)} m` : ""}
      </span>
      <span className="chat-live-meta">
        {live ? `Updating while shared \u00B7 ${minutes} min left` : "Location sharing ended"}
      </span>
      <span className="chat-map">
        <iframe
          title="Location on Google Maps"
          src={`https://maps.google.com/maps?q=${message.lat},${message.lng}&z=15&output=embed`}
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      </span>
      <span className="chat-location-actions">
        <a
          className="chat-map-link"
          href={`https://www.google.com/maps/search/?api=1&query=${message.lat},${message.lng}`}
          target="_blank"
          rel="noreferrer"
        >
          Open in Maps
        </a>
        {mine && live && (
          <button type="button" className="link-btn" onClick={onStop}>
            Stop sharing
          </button>
        )}
      </span>
    </span>
  );
}

export default function ChatsView({ session, books, initialKey, onBack, onOpenBook, onBookStatus }) {
  const [messages, setMessages] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [selectedKey, setSelectedKey] = useState(initialKey || null);
  const [seen, setSeen] = useState(() => readSeen());
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [share, setShare] = useState(null);
  const endRef = useRef(null);
  const watchRef = useRef(null);
  const lastUpdateRef = useRef(0);

  const userId = session?.user?.id;
  const senderName = session?.user?.name || session?.user?.email?.split("@")[0] || "Reader";

  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      const rows = await listAllMessages();
      setMessages(rows);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(
    () => () => {
      if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
    },
    [],
  );

  const booksById = useMemo(() => new Map(books.map((book) => [book.id, book])), [books]);

  const conversations = useMemo(() => {
    const map = new Map();
    for (const message of messages) {
      const key = `${message.bookId}:${message.buyerId}`;
      let item = map.get(key);
      if (!item) {
        item = {
          key,
          bookId: message.bookId,
          buyerId: message.buyerId,
          title: booksById.get(message.bookId)?.title || "Book",
          photo: booksById.get(message.bookId)?.photo || "",
          price: booksById.get(message.bookId)?.price,
          last: message.kind === "location" ? "Shared a location" : message.body,
          lastAt: message.createdAt,
          lastFromMe: message.senderId === userId,
          buyerName: message.buyerId === userId ? senderName : message.senderName,
        };
        map.set(key, item);
      }
      if (message.buyerId !== userId && !item.buyerNameFromSeller) {
        item.buyerName =
          messages.find(
            (m) => m.buyerId === message.buyerId && m.senderId === message.buyerId,
          )?.senderName || item.buyerName;
        item.buyerNameFromSeller = true;
      }
      item.last = message.kind === "location" ? "Shared a location" : message.body;
      item.lastAt = message.createdAt;
      item.lastFromMe = message.senderId === userId;
    }
    return [...map.values()].sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt));
  }, [messages, booksById, senderName, userId]);

  const unread = conversations.filter(
    (item) => !item.lastFromMe && (!seen[item.key] || new Date(seen[item.key]) < new Date(item.lastAt)),
  );

  const selected = conversations.find((item) => item.key === selectedKey) || null;
  const threadMessages = selected
    ? messages.filter((m) => m.bookId === selected.bookId && m.buyerId === selected.buyerId)
    : [];
  const book = selected ? booksById.get(selected.bookId) : null;
  const isOwner = Boolean(book && userId && book.ownerId === userId);

  useEffect(() => {
    if (!selected) return;
    const next = { ...seen, [selected.key]: new Date().toISOString() };
    setSeen(next);
    writeSeen(next);
  }, [selected?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [threadMessages.length]);

  useEffect(() => {
    if (!selected || !isOwner) return;
    listPurchases(selected.bookId).then(setPurchases).catch(() => setPurchases([]));
  }, [isOwner, selected?.bookId]); // eslint-disable-line react-hooks/exhaustive-deps

  const purchase = selected
    ? purchases.find((item) => item.buyerId === selected.buyerId)
    : null;

  async function handleSend(event) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !selected) return;
    setBusy(true);
    setError("");
    try {
      await sendMessage({
        bookId: selected.bookId,
        buyerId: selected.buyerId,
        senderName,
        body,
      });
      setDraft("");
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startSharing() {
    if (!selected) return;
    if (!navigator.geolocation) {
      setError("This browser cannot share a location.");
      return;
    }
    setError("");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const expiresAt = new Date(Date.now() + SHARE_MINUTES * 60000).toISOString();
        try {
          const message = await sendLocation({
            bookId: selected.bookId,
            buyerId: selected.buyerId,
            senderName,
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy,
            expiresAt,
          });
          setShare({ id: message.id, expiresAt });
          await refresh();
          watchRef.current = navigator.geolocation.watchPosition(
            async (next) => {
              const now = Date.now();
              if (now - lastUpdateRef.current < UPDATE_EVERY_MS) return;
              lastUpdateRef.current = now;
              try {
                await updateLocation(message.id, {
                  lat: next.coords.latitude,
                  lng: next.coords.longitude,
                  accuracy: next.coords.accuracy,
                });
                await refresh();
              } catch {
                // a failed position update must not break the chat
              }
            },
            () => {},
            { enableHighAccuracy: true, maximumAge: 5000 },
          );
        } catch (err) {
          setError(err.message);
        }
      },
      () => setError("Location permission was denied or unavailable."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function stopSharing() {
    if (watchRef.current != null) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }
    if (share) {
      await updateLocation(share.id, { expiresAt: new Date().toISOString() }).catch(() => {});
      setShare(null);
      await refresh();
    }
  }

  async function answer(status) {
    if (!purchase) return;
    setBusy(true);
    try {
      await setPurchaseStatus(purchase.id, status);
      if (status === "accepted" && onBookStatus) {
        await onBookStatus(selected.bookId, "reserved");
      }
      setPurchases(await listPurchases(selected.bookId));
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (selected) {
    return (
      <section className="chat-screen" aria-label="Conversation">
        <header className="chat-screen-head">
          <button type="button" className="icon-btn" onClick={() => setSelectedKey(null)} aria-label="Back to chats">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <div className="chat-screen-title">
            <strong>{isOwner ? selected.buyerName : book?.seller || "Seller"}</strong>
            <button type="button" className="link-btn chat-book-link" onClick={() => onOpenBook(book)}>
              {selected.title} · {formatPrice(selected.price)}
            </button>
          </div>
        </header>

        {isOwner && book && (
          <div className="chat-book-bar">
            <span>
              This copy is <strong>{book.status}</strong>
            </span>
            {purchase && <span className="chip thread-status">{purchase.status}</span>}
          </div>
        )}

        <div className="chat-screen-list" role="log" aria-live="polite">
          {threadMessages.map((message) => (
            <div
              key={message.id}
              className={message.senderId === userId ? "chat-bubble chat-mine" : "chat-bubble chat-theirs"}
            >
              <span className="chat-name">{message.senderName}</span>
              {message.kind === "location" ? (
                <LocationBubble
                  message={message}
                  mine={message.senderId === userId}
                  onStop={stopSharing}
                />
              ) : (
                <span className="chat-body">{message.body}</span>
              )}
              <span className="chat-time">{timeAgo(message.createdAt)}</span>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {share && (
          <div className="chat-decision">
            <span className="trade-hint">
              Sharing live location for {SHARE_MINUTES} minutes. It stops updating when sharing
              ends.
            </span>
            <button type="button" className="btn-ghost btn-small" onClick={stopSharing}>
              Stop sharing
            </button>
          </div>
        )}

        {isOwner && purchase && purchase.status === "requested" && (
          <div className="chat-decision">
            <span className="trade-hint">Buy request for {formatPrice(purchase.amount)}</span>
            <button type="button" className="btn-primary btn-small" onClick={() => answer("accepted")} disabled={busy}>
              Accept
            </button>
            <button type="button" className="btn-ghost btn-small" onClick={() => answer("declined")} disabled={busy}>
              Decline
            </button>
          </div>
        )}

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        <form className="chat-screen-form" onSubmit={handleSend}>
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Write a message"
            maxLength={1000}
            aria-label="Write a message"
          />
          <button
            type="button"
            className="btn-ghost btn-small chat-locate"
            onClick={startSharing}
            disabled={busy || Boolean(share)}
            aria-label="Share live location"
            title="Share live location"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="10" r="2.4" stroke="currentColor" strokeWidth="1.6" />
            </svg>
            Locate
          </button>
          <button type="submit" className="btn-primary" disabled={busy || !draft.trim()}>
            Send
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="chats-screen" aria-label="Chats">
      <div className="chats-head">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Back to books">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <div>
          <h1 className="page-title">Chats</h1>
          <p className="page-sub">
            {conversations.length} conversation{conversations.length === 1 ? "" : "s"}
            {unread.length > 0 ? ` · ${unread.length} unread` : ""}
          </p>
        </div>
      </div>

      {loading && <div className="loading">Loading chats...</div>}

      {!loading && conversations.length === 0 && (
        <div className="empty">
          <h2>No chats yet</h2>
          <p>When you ask a seller a question or someone asks about your book, the conversation appears here.</p>
          <button type="button" className="btn-ghost" onClick={onBack}>
            Browse books
          </button>
        </div>
      )}

      <div className="conversation-list">
        {conversations.map((item) => {
          const isUnread =
            !item.lastFromMe &&
            (!seen[item.key] || new Date(seen[item.key]) < new Date(item.lastAt));
          return (
            <button
              key={item.key}
              type="button"
              className="conversation"
              onClick={() => setSelectedKey(item.key)}
            >
              <span
                className={item.photo ? "conversation-avatar conversation-avatar-photo" : "conversation-avatar"}
                aria-hidden="true"
              >
                {item.photo ? <img src={item.photo} alt="" /> : item.title.charAt(0)}
              </span>
              <span className="conversation-main">
                <span className="conversation-top">
                  <strong>{item.buyerId === userId ? booksById.get(item.bookId)?.seller || "Seller" : item.buyerName}</strong>
                  <span className="conversation-time">{timeAgo(item.lastAt)}</span>
                </span>
                <span className="conversation-book">{item.title}</span>
                <span className={isUnread ? "conversation-last conversation-unread" : "conversation-last"}>
                  {item.lastFromMe ? "You: " : ""}
                  {item.last}
                </span>
              </span>
              {isUnread && <span className="unread-dot" aria-label="Unread" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
