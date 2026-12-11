import { useCallback, useEffect, useRef, useState } from "react";
import { coverStyle, formatPrice, timeAgo } from "../lib/format.js";
import { estimatePrice } from "../lib/price.js";
import {
  clearGeminiKey,
  loadGeminiKey,
  recommendWithGemini,
  saveGeminiKey,
} from "../lib/gemini.js";
import {
  listMessages,
  listPurchases,
  requestPurchase,
  sendMessage,
  setPurchaseStatus,
} from "../lib/chat.js";

const POLL_MS = 5000;

export default function PriceCheckModal({
  listing,
  listings,
  session,
  isFavourite,
  onToggleFavourite,
  onStatusChange,
  onRequireSignIn,
  onClose,
}) {
  const [key, setKey] = useState(() => loadGeminiKey());
  const [keyDraft, setKeyDraft] = useState(() => loadGeminiKey());
  const [editingKey, setEditingKey] = useState(() => !loadGeminiKey());
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [messages, setMessages] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [draft, setDraft] = useState("");
  const [chatError, setChatError] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [openThread, setOpenThread] = useState(null);
  const chatEndRef = useRef(null);

  const userId = session?.user?.id;
  const isOwner = Boolean(userId) && listing.ownerId === userId;
  const buyerName = session?.user?.name || session?.user?.email?.split("@")[0] || "Reader";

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

  const refreshChat = useCallback(async () => {
    if (!userId) return;
    try {
      const rows = await listMessages(listing.id);
      setMessages(rows);
      if (listing.ownerId === userId) {
        setPurchases(await listPurchases(listing.id));
      }
    } catch (err) {
      setChatError(err.message);
    }
  }, [listing.id, listing.ownerId, userId]);

  useEffect(() => {
    if (!userId) return undefined;
    refreshChat();
    const timer = window.setInterval(refreshChat, POLL_MS);
    return () => window.clearInterval(timer);
  }, [refreshChat, userId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length, openThread]);

  const { title, author, price, condition, seller, location, description, createdAt, status, views } =
    listing;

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

  async function handleBuy() {
    if (!session) {
      onRequireSignIn();
      return;
    }
    setChatBusy(true);
    setChatError("");
    try {
      await requestPurchase({
        bookId: listing.id,
        sellerId: listing.ownerId,
        amount: listing.price,
      });
      const mine = messages.some((message) => message.buyerId === userId);
      if (!mine) {
        await sendMessage({
          bookId: listing.id,
          buyerId: userId,
          senderName: buyerName,
          body: `Hi ${seller}, I would like to buy "${title}" for ${formatPrice(price)}. Is it still available?`,
        });
      }
      await refreshChat();
    } catch (err) {
      setChatError(err.message);
    } finally {
      setChatBusy(false);
    }
  }

  async function handleSend(event) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const threadBuyerId = isOwner ? openThread : userId;
    if (!threadBuyerId) return;

    setChatBusy(true);
    setChatError("");
    try {
      await sendMessage({
        bookId: listing.id,
        buyerId: threadBuyerId,
        senderName: buyerName,
        body,
      });
      setDraft("");
      await refreshChat();
    } catch (err) {
      setChatError(err.message);
    } finally {
      setChatBusy(false);
    }
  }

  const myMessages = messages.filter((message) => message.buyerId === userId);
  const threads = [];
  for (const message of messages) {
    let thread = threads.find((item) => item.buyerId === message.buyerId);
    if (!thread) {
      thread = { buyerId: message.buyerId, name: message.senderName, last: message.body };
      threads.push(thread);
    }
    thread.last = message.body;
  }
  const activeThread = isOwner ? openThread : userId;
  const visibleMessages = messages.filter((message) => message.buyerId === activeThread);
  const activePurchase = isOwner
    ? purchases.find((item) => item.buyerId === activeThread)
    : null;
  const alreadyRequested = !isOwner && (purchases.some((item) => item.buyerId === userId) || myMessages.length > 0);

  async function answerRequest(nextStatus) {
    if (!activePurchase) return;
    setChatBusy(true);
    setChatError("");
    try {
      await setPurchaseStatus(activePurchase.id, nextStatus);
      if (nextStatus === "accepted") await onStatusChange("reserved");
      await refreshChat();
    } catch (err) {
      setChatError(err.message);
    } finally {
      setChatBusy(false);
    }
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
              <span className="chip">{listing.category}</span>
              <span className="details-muted">
                {seller}
                {location ? ` \u00B7 ${location}` : ""}
              </span>
            </p>
            <p className="details-muted">
              Listed {timeAgo(createdAt)} \u00B7 {views} view{views === 1 ? "" : "s"}
              {status !== "active" ? ` \u00B7 ${status}` : ""}
            </p>
            <button
              type="button"
              className={isFavourite ? "link-btn fav-link fav-link-on" : "link-btn fav-link"}
              onClick={() => onToggleFavourite(listing)}
              aria-pressed={Boolean(isFavourite)}
            >
              {isFavourite ? "\u2665 Saved" : "\u2661 Save"}
            </button>
            {description && <p className="details-desc">{description}</p>}
          </div>
        </div>

        {!isOwner && (
          <div className="trade-panel">
            <div className="trade-head">
              <h3>Buy this book</h3>
              <p className="trade-sub">
                No payment is taken here. Sending a request starts a private chat with {seller},
                who confirms the sale.
              </p>
            </div>

            {!session ? (
              <button type="button" className="btn-primary" onClick={onRequireSignIn}>
                Sign in to buy or ask a question
              </button>
            ) : (
              <>
                <div className="trade-actions">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={handleBuy}
                    disabled={chatBusy || alreadyRequested || status !== "active"}
                  >
                    {status === "sold"
                      ? "Sold"
                      : status === "reserved"
                        ? "Reserved"
                        : alreadyRequested
                          ? "Request sent"
                          : chatBusy
                            ? "Sending request..."
                            : `Buy for ${formatPrice(price)}`}
                  </button>
                  <span className="trade-hint">
                    {status !== "active"
                      ? "This copy is no longer available to buy."
                      : alreadyRequested
                        ? "Your request is in the chat below."
                        : "Or ask the seller a question first."}
                  </span>
                </div>

                {chatError && (
                  <p className="auth-error" role="alert">
                    {chatError}
                  </p>
                )}

                <div className="chat-block">
                  <p className="chat-title">
                    {myMessages.length > 0 ? "Chat with the seller" : "Ask a question"}
                  </p>
                  <div className="chat-list" role="log" aria-live="polite">
                    {myMessages.length === 0 && (
                      <p className="chat-empty">
                        No messages yet. Ask about condition, pickup or shipping.
                      </p>
                    )}
                    {myMessages.map((message) => (
                      <div
                        key={message.id}
                        className={
                          message.senderId === userId
                            ? "chat-bubble chat-mine"
                            : "chat-bubble chat-theirs"
                        }
                      >
                        <span className="chat-name">{message.senderName}</span>
                        <span className="chat-body">{message.body}</span>
                        <span className="chat-time">{timeAgo(message.createdAt)}</span>
                      </div>
                    ))}
                    <div ref={chatEndRef} />
                  </div>

                  <form className="chat-form" onSubmit={handleSend}>
                    <input
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      placeholder={`Message ${seller}`}
                      maxLength={1000}
                      aria-label="Message the seller"
                    />
                    <button
                      type="submit"
                      className="btn-primary btn-small"
                      disabled={chatBusy || !draft.trim()}
                    >
                      Send
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        )}

        {isOwner && (
          <div className="trade-panel">
            <div className="trade-head">
              <h3>Enquiries</h3>
              <p className="trade-sub">
                {threads.length === 0
                  ? "No one has asked about this copy yet."
                  : `${threads.length} conversation${threads.length === 1 ? "" : "s"} about this copy.`}
              </p>
            </div>

            <div className="owner-status">
              {status !== "sold" ? (
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  onClick={() => onStatusChange("sold")}
                >
                  Mark as sold
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  onClick={() => onStatusChange("active")}
                >
                  Mark as available
                </button>
              )}
              {status === "active" && (
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  onClick={() => onStatusChange("reserved")}
                >
                  Reserve
                </button>
              )}
            </div>

            {threads.length > 0 && (
              <div className="thread-list">
                {threads.map((thread) => {
                  const purchase = purchases.find((item) => item.buyerId === thread.buyerId);
                  return (
                    <button
                      key={thread.buyerId}
                      type="button"
                      className={
                        openThread === thread.buyerId ? "thread-btn thread-active" : "thread-btn"
                      }
                      onClick={() => setOpenThread(thread.buyerId)}
                    >
                      <span className="thread-name">{thread.name}</span>
                      <span className="thread-last">{thread.last}</span>
                      {purchase && <span className="chip thread-status">{purchase.status}</span>}
                    </button>
                  );
                })}
              </div>
            )}

            {openThread && (
              <div className="chat-block">
                <div className="chat-list" role="log" aria-live="polite">
                  {visibleMessages.map((message) => (
                    <div
                      key={message.id}
                      className={
                        message.senderId === userId
                          ? "chat-bubble chat-mine"
                          : "chat-bubble chat-theirs"
                      }
                    >
                      <span className="chat-name">{message.senderName}</span>
                      <span className="chat-body">{message.body}</span>
                      <span className="chat-time">{timeAgo(message.createdAt)}</span>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                {activePurchase && (
                  <div className="owner-status">
                    {activePurchase.status === "requested" ? (
                      <>
                        <button
                          type="button"
                          className="btn-primary btn-small"
                          onClick={() => answerRequest("accepted")}
                          disabled={chatBusy}
                        >
                          Accept request
                        </button>
                        <button
                          type="button"
                          className="btn-ghost btn-small"
                          onClick={() => answerRequest("declined")}
                          disabled={chatBusy}
                        >
                          Decline
                        </button>
                      </>
                    ) : (
                      <span className="trade-hint">
                        Request {activePurchase.status}. The book is marked {status}.
                      </span>
                    )}
                  </div>
                )}

                <form className="chat-form" onSubmit={handleSend}>
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Reply to the buyer"
                    maxLength={1000}
                    aria-label="Reply to the buyer"
                  />
                  <button
                    type="submit"
                    className="btn-primary btn-small"
                    disabled={chatBusy || !draft.trim()}
                  >
                    Send
                  </button>
                </form>
              </div>
            )}

            {chatError && (
              <p className="auth-error" role="alert">
                {chatError}
              </p>
            )}
          </div>
        )}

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
