import { useEffect, useRef, useState } from "react";
import { CATEGORIES, CONDITIONS } from "../data/seed.js";
import { fileToPhotoDataUrl, isImageFile } from "../lib/images.js";
import {
  assessConditionWithGemini,
  loadGeminiKey,
  saveGeminiKey,
} from "../lib/gemini.js";

const EMPTY = {
  title: "",
  author: "",
  price: "",
  condition: "Good",
  category: "Fiction",
  location: "",
  description: "",
};

function validate(form) {
  const errors = {};

  if (form.title.trim().length < 2) errors.title = "Add the book title.";
  if (form.author.trim().length < 2) errors.author = "Add the author.";

  const price = Number(form.price);
  if (!form.price.trim()) {
    errors.price = "Add a price in rupees.";
  } else if (!Number.isFinite(price) || price <= 0) {
    errors.price = "Price must be a number above zero.";
  } else if (price > 1000000) {
    errors.price = "That price looks too high. Keep it under 10,00,000.";
  }

  if (form.description.length > 500) errors.description = "Keep the description under 500 characters.";

  return errors;
}

export default function PostBookModal({ open, onClose, onSubmit, sellerName }) {
  const [form, setForm] = useState(EMPTY);
  const [photo, setPhoto] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [aiNotes, setAiNotes] = useState("");
  const [key, setKey] = useState(() => loadGeminiKey());
  const [keyDraft, setKeyDraft] = useState("");
  const [showKeyField, setShowKeyField] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const titleRef = useRef(null);
  const fileRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;

    setForm(EMPTY);
    setPhoto("");
    setPhotoError("");
    setAiNotes("");
    setErrors({});
    setFormError("");
    setBusy(false);
    setPhotoBusy(false);
    setKey(loadGeminiKey());
    setKeyDraft("");
    setShowKeyField(false);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => titleRef.current?.focus(), 40);

    function onKeyDown(event) {
      if (event.key === "Escape") onCloseRef.current();
    }
    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  function update(field) {
    return (event) => {
      const value = event.target.value;
      setForm((prev) => ({ ...prev, [field]: value }));
      setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
    };
  }

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setPhotoError("");
    setAiNotes("");
    if (!isImageFile(file)) {
      setPhotoError("Choose a JPG, PNG or WebP photo.");
      return;
    }

    setPhotoBusy(true);
    try {
      setPhoto(await fileToPhotoDataUrl(file));
    } catch (err) {
      setPhotoError(err.message || "Could not process that photo.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function readCondition() {
    if (!photo || !key) return;
    setPhotoBusy(true);
    setPhotoError("");
    try {
      const result = await assessConditionWithGemini({ key, photo });
      setForm((prev) => ({ ...prev, condition: result.condition }));
      setAiNotes(result.notes ? `Gemini saw: ${result.notes}` : "Gemini set the condition.");
    } catch (err) {
      setPhotoError(err.message || "Gemini could not read the photo.");
    } finally {
      setPhotoBusy(false);
    }
  }

  function handleSaveKey(event) {
    event.preventDefault();
    const clean = keyDraft.trim();
    if (!clean) return;
    saveGeminiKey(clean);
    setKey(clean);
    setShowKeyField(false);
    setKeyDraft("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const first = Object.keys(found)[0];
      document.getElementById(`field-${first}`)?.focus();
      return;
    }

    setBusy(true);
    setFormError("");
    try {
      await onSubmit({
        title: form.title.trim(),
        author: form.author.trim(),
        price: Number(form.price),
        condition: form.condition,
        category: form.category,
        location: form.location.trim(),
        description: form.description.trim(),
        photo,
      });
      onClose();
    } catch (err) {
      setFormError(err.message || "Could not publish the listing.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="post-title">
        <div className="modal-head">
          <div>
            <h2 id="post-title">Post a book for sale</h2>
            <p className="modal-sub">Listed as {sellerName}. Buyers will see your name.</p>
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

        <form className="modal-form" onSubmit={handleSubmit} noValidate>
          <div className="photo-field">
            <div className="photo-head">
              <span className="photo-label">Photo of your copy</span>
              <span className="photo-required">Recommended</span>
            </div>

            <div className="photo-row">
              <div className={photo ? "photo-thumb photo-thumb-filled" : "photo-thumb"}>
                {photo ? (
                  <img src={photo} alt="Your book" />
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2" stroke="#6B645C" strokeWidth="1.6" />
                    <circle cx="8.5" cy="10" r="1.5" fill="#6B645C" />
                    <path d="m4 17 5-4 3 2 4-3 4 4" stroke="#6B645C" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                )}
              </div>

              <div className="photo-actions">
                <input
                  ref={fileRef}
                  id="field-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFile}
                  className="photo-input"
                />
                <div className="photo-buttons">
                  <button
                    type="button"
                    className="btn-ghost btn-small"
                    onClick={() => fileRef.current?.click()}
                    disabled={photoBusy}
                  >
                    {photoBusy ? "Working..." : photo ? "Replace photo" : "Choose photo"}
                  </button>
                  {photo && (
                    <button
                      type="button"
                      className="link-btn photo-remove"
                      onClick={() => {
                        setPhoto("");
                        setAiNotes("");
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>

                {photo && (
                  <div className="photo-ai">
                    {key ? (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={readCondition}
                        disabled={photoBusy}
                      >
                        AI: read the condition from this photo
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => setShowKeyField((value) => !value)}
                      >
                        Add a Gemini key to let AI read the condition
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {showKeyField && !key && (
              <div className="photo-key">
                <input
                  type="password"
                  value={keyDraft}
                  onChange={(event) => setKeyDraft(event.target.value)}
                  placeholder="AIza... (stored in this browser only)"
                  autoComplete="off"
                  aria-label="Gemini API key"
                />
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  onClick={handleSaveKey}
                  disabled={!keyDraft.trim()}
                >
                  Save key
                </button>
              </div>
            )}

            {aiNotes && <p className="ai-note">{aiNotes}</p>}
            {photoError && (
              <p className="error-text" role="alert">
                {photoError}
              </p>
            )}
            <p className="photo-hint">
              Shown to buyers. JPG, PNG or WebP only - other files are rejected. The photo is stored with the listing and sent to Google only when
              you ask AI to read it.
            </p>
          </div>

          <div className={errors.title ? "field field-error" : "field"}>
            <label htmlFor="field-title">Book title</label>
            <input
              id="field-title"
              ref={titleRef}
              value={form.title}
              onChange={update("title")}
              placeholder="The God of Small Things"
              maxLength={120}
              aria-invalid={Boolean(errors.title)}
              required
            />
            {errors.title && <p className="error-text">{errors.title}</p>}
          </div>

          <div className="field-row">
            <div className={errors.author ? "field field-error" : "field"}>
              <label htmlFor="field-author">Author</label>
              <input
                id="field-author"
                value={form.author}
                onChange={update("author")}
                placeholder="Arundhati Roy"
                maxLength={80}
                aria-invalid={Boolean(errors.author)}
                required
              />
              {errors.author && <p className="error-text">{errors.author}</p>}
            </div>

            <div className={errors.price ? "field field-error" : "field"}>
              <label htmlFor="field-price">Price (INR)</label>
              <input
                id="field-price"
                value={form.price}
                onChange={update("price")}
                inputMode="numeric"
                placeholder="320"
                aria-invalid={Boolean(errors.price)}
                required
              />
              {errors.price && <p className="error-text">{errors.price}</p>}
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="field-category">Category</label>
              <select id="field-category" value={form.category} onChange={update("category")}>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="field-condition">Condition</label>
              <select id="field-condition" value={form.condition} onChange={update("condition")}>
                {CONDITIONS.map((condition) => (
                  <option key={condition} value={condition}>
                    {condition}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="field-location">Location</label>
            <input
              id="field-location"
              value={form.location}
              onChange={update("location")}
              placeholder="Chennai"
              maxLength={40}
            />
          </div>

          <div className={errors.description ? "field field-error" : "field"}>
            <label htmlFor="field-description">Description (optional)</label>
            <textarea
              id="field-description"
              value={form.description}
              onChange={update("description")}
              rows={3}
              placeholder="Condition details, edition, pickup or shipping preference."
              maxLength={500}
            />
            {errors.description && <p className="error-text">{errors.description}</p>}
          </div>

          {formError && (
            <p className="auth-error" role="alert">
              {formError}
            </p>
          )}

          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? "Publishing..." : "Publish listing"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
