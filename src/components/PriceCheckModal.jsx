import { useEffect, useState } from "react";
import { coverStyle, formatPrice, timeAgo } from "../lib/format.js";
import { estimatePrice } from "../lib/price.js";
import {
  clearGeminiKey,
  loadGeminiKey,
  recommendWithGemini,
  saveGeminiKey,
} from "../lib/gemini.js";

export default function PriceCheckModal({ listing, listings, onClose }) {
  const [key, setKey] = useState(() => loadGeminiKey());
  const [keyDraft, setKeyDraft] = useState(() => loadGeminiKey());
  const [editingKey, setEditingKey] = useState(() => !loadGeminiKey());
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const { title, author, price, condition, seller, location, description, createdAt } = listing;

  async function askGemini() {
    setBusy(true);
    setError("");
    try {
      setResult(await recommendWithGemini({ key, listing, listings }));
    } catch (err) {
      setError(err.message || "Gemini could not answer. Try the local estimate.");
    } finally {
      setBusy(false);
    }
  }

  function estimateLocally() {
    setError("");
    setResult({ ...estimatePrice(listing, listings), source: "local" });
  }

  function handleSaveKey(event) {
    event.preventDefault();
    const clean = keyDraft.trim();
    if (!clean) return;
    saveGeminiKey(clean);
    setKey(clean);
    setEditingKey(false);
    setResult(null);
    setError("");
  }

  function handleForgetKey() {
    clearGeminiKey();
    setKey("");
    setKeyDraft("");
    setEditingKey(true);
    setResult(null);
    setError("");
  }

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal modal-details" role="dialog" aria-modal="true" aria-labelledby="details-title">
        <div className="modal-head">
          <div>
            <h2 id="details-title">{title}</h2>
            <p className="modal-sub">{author}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6 6 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="details-top">
          <div
            className={listing.photo ? "details-cover details-cover-filled" : "details-cover"}
            style={listing.photo ? undefined : coverStyle(title)}
            aria-hidden="true"
          >
            {listing.photo ? (
              <img src={listing.photo} alt="" className="details-cover-img" />
            ) : (
              <span className="details-cover-title">{title}</span>
            )}
          </div>
          <div className="details-facts">
            <p className="details-price">{formatPrice(price)}</p>
            <p className="details-line">
              <span className="chip">{condition}</span>
              <span className="details-muted">
                {seller}
                {location ? ` \u00B7 ${location}` : ""}
              </span>
            </p>
            <p className="details-muted">Listed {timeAgo(createdAt)}</p>
            {description && <p className="details-desc">{description}</p>}
          </div>
        </div>

        <div className="ai-panel">
          <div className="ai-panel-head">
            <h3>Is this a fair price?</h3>
            <p className="ai-panel-sub">
              Gemini judges the asking price against the other listings. Your key stays in this
              browser and is sent only to Google.
            </p>
          </div>

          {editingKey ? (
            <form className="ai-key-form" onSubmit={handleSaveKey}>
              <label htmlFor="gemini-key">Your Gemini API key</label>
              <input
                id="gemini-key"
                type="password"
                value={keyDraft}
                onChange={(event) => setKeyDraft(event.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                spellCheck="false"
              />
              <div className="ai-key-actions">
                <button type="submit" className="btn-primary" disabled={!keyDraft.trim()}>
                  Save key
                </button>
                {key && (
                  <>
                    <button type="button" className="btn-ghost" onClick={() => setEditingKey(false)}>
                      Cancel
                    </button>
                    <button type="button" className="link-btn" onClick={handleForgetKey}>
                      Forget key
                    </button>
                  </>
                )}
              </div>
              <p className="ai-hint">
                Free key at{" "}
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                  aistudio.google.com/apikey
                </a>
                . It is stored in this browser only, and every price check sends it to Google with
                the book details and comparable prices.
              </p>
            </form>
          ) : (
            <div className="ai-actions">
              <button type="button" className="btn-primary" onClick={askGemini} disabled={busy}>
                {busy ? "Asking Gemini..." : "Ask Gemini"}
              </button>
              <button type="button" className="btn-ghost" onClick={estimateLocally} disabled={busy}>
                Estimate locally
              </button>
              <button
                type="button"
                className="link-btn ai-key-link"
                onClick={() => {
                  setKeyDraft(key);
                  setEditingKey(true);
                }}
              >
                Change key
              </button>
            </div>
          )}

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          {result && (
            <div className={`ai-result ai-${result.tone} ai-spaced`} role="status">
              <div className="ai-result-head">
                <span className="ai-verdict">{result.verdict}</span>
                {result.low && (
                  <span className="ai-range">
                    fair range {formatPrice(result.low)} - {formatPrice(result.high)}
                  </span>
                )}
              </div>
              <p className="ai-reason">{result.reason}</p>
              {result.fair && (
                <p className="ai-fair">
                  Suggested fair price: <strong>{formatPrice(result.fair)}</strong>
                </p>
              )}
              <p className="ai-source">
                {result.source === "gemini"
                  ? result.sawPhoto
                    ? "From Gemini, using your own API key and the listing photo"
                    : "From Gemini, using your own API key"
                  : "Local estimate from comparable listings, no model involved"}
              </p>
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
