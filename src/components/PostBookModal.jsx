import { useEffect, useRef, useState } from "react";
import { CONDITIONS } from "../data/seed.js";

const EMPTY = {
  title: "",
  author: "",
  price: "",
  condition: "Good",
  seller: "",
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

  if (form.seller.trim().length < 2) errors.seller = "Add your name so buyers can reach you.";
  if (form.description.length > 500) errors.description = "Keep the description under 500 characters.";

  return errors;
}

export default function PostBookModal({ open, onClose, onSubmit, defaultSeller }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const titleRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    setForm({ ...EMPTY, seller: defaultSeller || "" });
    setErrors({});

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = window.setTimeout(() => titleRef.current?.focus(), 40);

    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, defaultSeller, onClose]);

  if (!open) return null;

  function update(field) {
    return (event) => {
      const value = event.target.value;
      setForm((prev) => ({ ...prev, [field]: value }));
      setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
    };
  }

  function handleSubmit(event) {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const first = Object.keys(found)[0];
      document.getElementById(`field-${first}`)?.focus();
      return;
    }

    onSubmit({
      title: form.title.trim(),
      author: form.author.trim(),
      price: Number(form.price),
      condition: form.condition,
      seller: form.seller.trim(),
      location: form.location.trim(),
      description: form.description.trim(),
    });
    onClose();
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
            <p className="modal-sub">Listings are saved in this browser for this demo.</p>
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
              <label htmlFor="field-condition">Condition</label>
              <select id="field-condition" value={form.condition} onChange={update("condition")}>
                {CONDITIONS.map((condition) => (
                  <option key={condition} value={condition}>
                    {condition}
                  </option>
                ))}
              </select>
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
          </div>

          <div className={errors.seller ? "field field-error" : "field"}>
            <label htmlFor="field-seller">Your name</label>
            <input
              id="field-seller"
              value={form.seller}
              onChange={update("seller")}
              placeholder="Sanjay"
              maxLength={40}
              aria-invalid={Boolean(errors.seller)}
              required
            />
            {errors.seller && <p className="error-text">{errors.seller}</p>}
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

          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Publish listing
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
