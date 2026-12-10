import { useEffect, useState } from "react";
import { coverStyle, formatPrice, timeAgo } from "../lib/format.js";
import { estimatePrice } from "../lib/price.js";

export default function PriceCheckModal({ listing, listings, onClose }) {
  const [result, setResult] = useState(null);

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
          <div className="details-cover" style={coverStyle(title)} aria-hidden="true">
            <span className="details-cover-title">{title}</span>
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
              Compared with the other {listings.length - 1} listings on BookBazaar, adjusted for
              condition.
            </p>
          </div>

          {!result && (
            <button
              type="button"
              className="btn-primary ai-button"
              onClick={() => setResult(estimatePrice(listing, listings))}
            >
              Check the fair price
            </button>
          )}

          {result && (
            <div className={`ai-result ai-${result.tone}`} role="status">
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
