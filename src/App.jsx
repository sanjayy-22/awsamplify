import { useEffect, useMemo, useState } from "react";
import Header from "./components/Header.jsx";
import BookCard from "./components/BookCard.jsx";
import PostBookModal from "./components/PostBookModal.jsx";
import { seedListings } from "./data/seed.js";
import {
  clearProfile,
  loadListings,
  loadProfile,
  saveListings,
  saveProfile,
} from "./lib/storage.js";

function newId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `listing-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

export default function App() {
  const [listings, setListings] = useState(() => loadListings(seedListings));
  const [profile, setProfile] = useState(() => loadProfile());
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [showMine, setShowMine] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    saveListings(listings);
  }, [listings]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const mineCount = listings.filter((listing) => listing.mine).length;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();

    const rows = listings.filter((listing) => {
      if (showMine && !listing.mine) return false;
      if (!needle) return true;
      return [listing.title, listing.author, listing.seller, listing.description]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });

    const sorted = [...rows];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    else sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return sorted;
  }, [listings, query, sort, showMine]);

  function handleSaveProfile(name) {
    const next = { name };
    saveProfile(next);
    setProfile(next);
    setToast(`Signed in as ${name}`);
  }

  function handleSignOut() {
    clearProfile();
    setProfile(null);
    setShowMine(false);
    setToast("Signed out");
  }

  function handlePost(fields) {
    const listing = {
      ...fields,
      id: newId(),
      mine: true,
      createdAt: new Date().toISOString(),
    };

    setListings((prev) => [listing, ...prev]);
    setShowMine(false);
    setQuery("");
    setSort("newest");
    setToast(`"${listing.title}" is listed.`);

    if (!profile) {
      const next = { name: fields.seller };
      saveProfile(next);
      setProfile(next);
    }
  }

  function clearFilters() {
    setQuery("");
    setShowMine(false);
  }

  const subtitle = `${visible.length} ${visible.length === 1 ? "listing" : "listings"}${
    query ? ` for "${query}"` : ""
  }${showMine ? " \u00B7 your listings" : ""}`;

  return (
    <>
      <Header
        query={query}
        onQuery={setQuery}
        profile={profile}
        myCount={mineCount}
        showMine={showMine}
        onToggleMine={() => setShowMine((value) => !value)}
        onSaveProfile={handleSaveProfile}
        onSignOut={handleSignOut}
        onPost={() => setModalOpen(true)}
      />

      <main className="main">
        <div className="toolbar">
          <div>
            <h1 className="page-title">Books for sale</h1>
            <p className="page-sub">{subtitle}</p>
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

        {visible.length > 0 ? (
          <div className="grid">
            {visible.map((listing) => (
              <BookCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" stroke="#6B645C" strokeWidth="1.6" />
              <path d="m16 16 4.5 4.5" stroke="#6B645C" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <h2>{showMine ? "You have not listed a book yet" : "No books match that search"}</h2>
            <p>
              {showMine
                ? "Post your first book and it will show up here."
                : "Try a different title or author, or clear the search."}
            </p>
            <button type="button" className="btn-ghost" onClick={clearFilters}>
              {showMine ? "Show all listings" : "Clear search"}
            </button>
          </div>
        )}
      </main>

      <button
        type="button"
        className="fab"
        onClick={() => setModalOpen(true)}
        aria-label="Post a book for sale"
        data-label="Post a book for sale"
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </button>

      <PostBookModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handlePost}
        defaultSeller={profile?.name || ""}
      />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
