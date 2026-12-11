import { useCallback, useEffect, useMemo, useState } from "react";
import Header from "./components/Header.jsx";
import BookCard from "./components/BookCard.jsx";
import PostBookModal from "./components/PostBookModal.jsx";
import SignInModal from "./components/SignInModal.jsx";
import PriceCheckModal from "./components/PriceCheckModal.jsx";
import { getSession, signOut } from "./lib/auth.js";
import { createBook, deleteBook, listBooks } from "./lib/books.js";

export default function App() {
  const [session, setSession] = useState(undefined);
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState("loading");
  const [statusError, setStatusError] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [showMine, setShowMine] = useState(false);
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
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const userId = session?.user?.id;
  const sellerName =
    session?.user?.name || session?.user?.email?.split("@")[0] || "Reader";
  const myCount = books.filter((book) => book.ownerId === userId).length;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();

    const rows = books.filter((book) => {
      if (showMine && book.ownerId !== userId) return false;
      if (!needle) return true;
      return [book.title, book.author, book.seller, book.description]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });

    const sorted = [...rows];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    else sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return sorted;
  }, [books, query, sort, showMine, userId]);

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

  async function handleSignOut() {
    await signOut();
    setSession(null);
    setShowMine(false);
    setToast("Signed out");
    setToastKind("ok");
  }

  async function handlePost(fields) {
    const row = await createBook(fields, sellerName);
    setBooks((prev) => [row, ...prev]);
    setShowMine(false);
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

  function clearFilters() {
    setQuery("");
    setShowMine(false);
  }

  const subtitle = `${visible.length} ${visible.length === 1 ? "listing" : "listings"}${
    query ? ` for "${query}"` : ""
  }${showMine ? " \u00B7 your listings" : ""}`;

  const mineEmpty = showMine && myCount === 0;

  return (
    <>
      <Header
        query={query}
        onQuery={setQuery}
        session={session}
        checkingSession={session === undefined}
        myCount={myCount}
        showMine={showMine}
        onToggleMine={() => setShowMine((value) => !value)}
        onSignOut={handleSignOut}
        onSignIn={() => {
          setSignInNote("");
          setSignInOpen(true);
        }}
        onPost={startPost}
      />

      <main className="main">
        <div className="toolbar">
          <div>
            <h1 className="page-title">Books for sale</h1>
            <p className="page-sub">
              {status === "ready" ? subtitle : "Loading listings"}
            </p>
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
                onOpen={setSelected}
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
                : query
                  ? "No books match that search"
                  : "No books listed yet"}
            </h2>
            <p>
              {mineEmpty
                ? "Post your first book and it will show up here."
                : query
                  ? "Try a different title or author, or clear the search."
                  : "Be the first to sell a book on BookBazaar."}
            </p>
            {query || showMine ? (
              <button type="button" className="btn-ghost" onClick={clearFilters}>
                {showMine ? "Show all listings" : "Clear search"}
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
          onRequireSignIn={() => {
            setSelected(null);
            setSignInNote("Sign in to buy a book or message the seller.");
            setSignInOpen(true);
          }}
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
