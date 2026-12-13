import { useCallback, useEffect, useMemo, useState } from "react";
import Header from "./components/Header.jsx";
import BookCard from "./components/BookCard.jsx";
import PostBookModal from "./components/PostBookModal.jsx";
import SignInModal from "./components/SignInModal.jsx";
import PriceCheckModal from "./components/PriceCheckModal.jsx";
import ChatsView from "./components/ChatsView.jsx";
import { CATEGORIES } from "./data/seed.js";
import { getSession, signOut } from "./lib/auth.js";
import { listAllMessages } from "./lib/chat.js";
import {
  createBook,
  deleteBook,
  listBooks,
  listFavourites,
  recordView,
  setBookStatus,
  setFavourite,
} from "./lib/books.js";

const SEEN_KEY = "bookbazaar.chatSeen.v1";

function readSeen() {
  try {
    return JSON.parse(window.localStorage.getItem(SEEN_KEY) || "{}");
  } catch {
    return {};
  }
}

export default function App() {
  const [session, setSession] = useState(undefined);
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState("loading");
  const [statusError, setStatusError] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [category, setCategory] = useState("All");
  const [view, setView] = useState("browse");
  const [favourites, setFavourites] = useState([]);
  const [chatKey, setChatKey] = useState(null);
  const [chatSummary, setChatSummary] = useState({ count: 0, unread: 0 });
  const [postOpen, setPostOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const [signInNote, setSignInNote] = useState("");
  const [pendingPost, setPendingPost] = useState(false);
  const [toast, setToast] = useState("");
  const [toastKind, setToastKind] = useState("ok");

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const rows = await listBooks();
      setBooks(rows);
      setStatus("ready");
    } catch (err) {
      setStatusError(err.message || "Could not load the listings.");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const current = await getSession();
        if (!cancelled) setSession(current);
      } catch {
        if (!cancelled) setSession(null);
      }
      if (!cancelled) await load();
    })();

    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    if (!session) {
      setFavourites([]);
      return undefined;
    }
    (async () => {
      try {
        const rows = await listFavourites();
        if (!cancelled) setFavourites(rows.map((row) => row.bookId));
      } catch {
        if (!cancelled) setFavourites([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const userId = session?.user?.id;

  useEffect(() => {
    if (!userId) {
      setChatSummary({ count: 0, unread: 0 });
      return undefined;
    }
    let cancelled = false;

    async function loadChats() {
      try {
        const rows = await listAllMessages();
        const latest = new Map();
        for (const message of rows) {
          latest.set(`${message.bookId}:${message.buyerId}`, message);
        }
        const seen = readSeen();
        let unread = 0;
        for (const [key, message] of latest) {
          if (
            message.senderId !== userId &&
            (!seen[key] || new Date(seen[key]) < new Date(message.createdAt))
          ) {
            unread += 1;
          }
        }
        if (!cancelled) {
          setChatSummary((prev) =>
            prev.count === latest.size && prev.unread === unread
              ? prev
              : { count: latest.size, unread },
          );
        }
      } catch {
        // a failed count must not break the page
      }
    }

    loadChats();
    const timer = window.setInterval(loadChats, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [userId, view]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const sellerName =
    session?.user?.name || session?.user?.email?.split("@")[0] || "Reader";
  const myCount = books.filter((book) => book.ownerId === userId).length;
  const favouriteSet = useMemo(() => new Set(favourites), [favourites]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();

    let rows = books.filter((book) => {
      if (view === "mine") return book.ownerId === userId;
      if (view === "favourites") return favouriteSet.has(book.id);
      return book.status !== "sold";
    });

    if (view === "browse" && category !== "All") {
      rows = rows.filter((book) => book.category === category);
    }

    if (needle) {
      rows = rows.filter((book) =>
        [book.title, book.author, book.seller, book.description, book.category]
          .join(" ")
          .toLowerCase()
          .includes(needle),
      );
    }

    const sorted = [...rows];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    else sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return sorted;
  }, [books, category, favouriteSet, query, sort, userId, view]);

  function startPost() {
    if (!session) {
      setSignInNote("Sign in to post your book.");
      setPendingPost(true);
      setSignInOpen(true);
      return;
    }
    setPostOpen(true);
  }

  function handleSignedIn(nextSession) {
    setSession(nextSession);
    setSignInOpen(false);
    setToast(`Signed in as ${nextSession?.user?.email || nextSession?.user?.name || "you"}`);
    setToastKind("ok");
    if (pendingPost) {
      setPendingPost(false);
      setPostOpen(true);
    }
  }

  function closeSignIn() {
    setSignInOpen(false);
    setPendingPost(false);
    setSignInNote("");
  }

  function requireSignIn(note) {
    setSelected(null);
    setSignInNote(note);
    setSignInOpen(true);
  }

  function showChats(key = null) {
    if (!session) {
      requireSignIn("Sign in to see your chats.");
      return;
    }
    setSelected(null);
    setChatKey(key);
    setView("chats");
  }

  async function handleSignOut() {
    await signOut();
    setSession(null);
    setView("browse");
    setToast("Signed out");
    setToastKind("ok");
  }

  async function handlePost(fields) {
    const row = await createBook(fields, sellerName);
    setBooks((prev) => [row, ...prev]);
    setView("browse");
    setQuery("");
    setSort("newest");
    setToast(`"${row.title}" is listed.`);
    setToastKind("ok");
  }

  async function handleRemove(id) {
    if (!window.confirm("Remove this listing? Buyers will no longer see it.")) return;
    try {
      await deleteBook(id);
      setBooks((prev) => prev.filter((book) => book.id !== id));
      setToast("Listing removed.");
      setToastKind("ok");
    } catch (err) {
      setToast(err.message);
      setToastKind("error");
    }
  }

  async function handleToggleFavourite(listing) {
    if (!session) {
      requireSignIn("Sign in to save books you like.");
      return;
    }
    const on = !favouriteSet.has(listing.id);
    setFavourites((prev) => (on ? [listing.id, ...prev] : prev.filter((id) => id !== listing.id)));
    try {
      await setFavourite(listing.id, on);
      setToast(on ? "Saved to favourites." : "Removed from favourites.");
      setToastKind("ok");
    } catch (err) {
      setFavourites((prev) => (on ? prev.filter((id) => id !== listing.id) : [listing.id, ...prev]));
      setToast(err.message);
      setToastKind("error");
    }
  }

  async function handleOpen(listing) {
    setSelected({ ...listing, views: listing.views + 1 });
    recordView(listing.id);
    setBooks((prev) =>
      prev.map((book) => (book.id === listing.id ? { ...book, views: book.views + 1 } : book)),
    );
  }

  async function handleBookStatus(bookId, nextStatus) {
    try {
      const updated = await setBookStatus(bookId, nextStatus);
      setBooks((prev) => prev.map((book) => (book.id === updated.id ? updated : book)));
      setSelected((prev) => (prev && prev.id === updated.id ? updated : prev));
      setToast(
        nextStatus === "sold"
          ? "Marked as sold."
          : nextStatus === "reserved"
            ? "Marked as reserved."
            : "Listing is active again.",
      );
      setToastKind("ok");
    } catch (err) {
      setToast(err.message);
      setToastKind("error");
    }
  }

  function handleStatusChange(nextStatus) {
    if (selected) handleBookStatus(selected.id, nextStatus);
  }

  const subtitle =
    view === "mine"
      ? `${visible.length} of your listings`
      : view === "favourites"
        ? `${visible.length} saved ${visible.length === 1 ? "book" : "books"}`
        : `${visible.length} ${visible.length === 1 ? "listing" : "listings"}${
            query ? ` for "${query}"` : ""
          }${category !== "All" ? ` in ${category}` : ""}`;

  const mineEmpty = view === "mine" && myCount === 0;

  const header = (
    <Header
      query={query}
      onQuery={setQuery}
      session={session}
      checkingSession={session === undefined}
      myCount={myCount}
      favouriteCount={favourites.length}
      chatCount={chatSummary.count}
      chatUnread={chatSummary.unread}
      view={view}
      onShowBrowse={() => setView("browse")}
      onShowMine={() => setView("mine")}
      onShowFavourites={() => setView("favourites")}
      onShowChats={() => showChats()}
      onSignOut={handleSignOut}
      onSignIn={() => {
        setSignInNote("");
        setSignInOpen(true);
      }}
    />
  );

  if (view === "chats") {
    return (
      <>
        {header}
        <main className="main main-chats">
          <ChatsView
            session={session}
            books={books}
            initialKey={chatKey}
            onBack={() => {
              setView("browse");
              setChatKey(null);
            }}
            onOpenBook={(book) => {
              if (book) handleOpen(book);
            }}
            onBookStatus={handleBookStatus}
          />
        </main>
        <SignInModal
          open={signInOpen}
          onClose={closeSignIn}
          onSignedIn={handleSignedIn}
          note={signInNote}
        />
        {toast && (
          <div className={toastKind === "error" ? "toast toast-error" : "toast"} role="status">
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {header}

      <main className="main">
        {view === "browse" && (
          <div className="chips-row" role="tablist" aria-label="Book categories">
            {["All", ...CATEGORIES].map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={category === item}
                className={category === item ? "cat-chip cat-chip-on" : "cat-chip"}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
        )}

        <div className="toolbar">
          <div>
            <h1 className="page-title">
              {view === "mine" ? "My listings" : view === "favourites" ? "Favourites" : "Books for sale"}
            </h1>
            <p className="page-sub">{status === "ready" ? subtitle : "Loading listings"}</p>
          </div>

          <label className="sort">
            <span>Sort</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="newest">Newest first</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
            </select>
          </label>
        </div>

        {status === "loading" && <div className="loading">Loading listings...</div>}

        {status === "error" && (
          <div className="empty">
            <h2>Could not load the listings</h2>
            <p>{statusError}</p>
            <button type="button" className="btn-ghost" onClick={load}>
              Try again
            </button>
          </div>
        )}

        {status === "ready" && visible.length > 0 && (
          <div className="grid">
            {visible.map((listing) => (
              <BookCard
                key={listing.id}
                listing={listing}
                canManage={listing.ownerId === userId}
                onRemove={handleRemove}
                onOpen={handleOpen}
                isFavourite={favouriteSet.has(listing.id)}
                onToggleFavourite={handleToggleFavourite}
              />
            ))}
          </div>
        )}

        {status === "ready" && visible.length === 0 && (
          <div className="empty">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" stroke="#6B645C" strokeWidth="1.6" />
              <path d="m16 16 4.5 4.5" stroke="#6B645C" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <h2>
              {mineEmpty
                ? "You have not listed a book yet"
                : view === "favourites"
                  ? "No saved books yet"
                  : view === "mine"
                    ? "Nothing here"
                    : query || category !== "All"
                      ? "No books match that search"
                      : "No books listed yet"}
            </h2>
            <p>
              {mineEmpty
                ? "Post your first book and it will show up here."
                : view === "favourites"
                  ? "Tap the heart on a listing to save it for later."
                  : view === "mine"
                    ? "Your active, reserved and sold listings appear here."
                    : query || category !== "All"
                      ? "Try another title, category or clear the search."
                      : "Be the first to sell a book on BookBazaar."}
            </p>
            {view !== "browse" || query || category !== "All" ? (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setQuery("");
                  setCategory("All");
                  setView("browse");
                }}
              >
                Browse all books
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={startPost}>
                Post the first book
              </button>
            )}
          </div>
        )}
      </main>

      <button
        type="button"
        className="fab"
        onClick={startPost}
        aria-label="Post a book for sale"
        data-label="Post a book for sale"
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </button>

      <PostBookModal
        open={postOpen}
        onClose={() => setPostOpen(false)}
        onSubmit={handlePost}
        sellerName={sellerName}
      />

      <SignInModal
        open={signInOpen}
        onClose={closeSignIn}
        onSignedIn={handleSignedIn}
        note={signInNote}
      />

      {selected && (
        <PriceCheckModal
          listing={selected}
          listings={books}
          session={session}
          isFavourite={favouriteSet.has(selected.id)}
          onToggleFavourite={handleToggleFavourite}
          onStatusChange={handleStatusChange}
          onOpenChat={() => {
            if (!session) {
              requireSignIn("Sign in to message the seller.");
              return;
            }
            const buyerId = selected.ownerId === userId ? null : userId;
            showChats(buyerId ? `${selected.id}:${buyerId}` : null);
          }}
          onRequireSignIn={() => requireSignIn("Sign in to buy a book or message the seller.")}
          onClose={() => setSelected(null)}
        />
      )}

      {toast && (
        <div
          className={toastKind === "error" ? "toast toast-error" : "toast"}
          role="status"
        >
          {toast}
        </div>
      )}
    </>
  );
}
