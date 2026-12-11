import { coverStyle, formatPrice, timeAgo } from "../lib/format.js";

export default function BookCard({ listing, canManage, onRemove, onOpen }) {
  const { title, author, price, condition, seller, location, createdAt } = listing;

  return (
    <article className="card">
      <div
        className={listing.photo ? "cover cover-with-photo" : "cover"}
        style={listing.photo ? undefined : coverStyle(title)}
      >
        <span className={canManage ? "badge badge-mine" : "badge"}>
          {canManage ? "Yours" : "Listed"}
        </span>
        {listing.photo ? (
          <img
            className="cover-img"
            src={listing.photo}
            alt={`${title} by ${author}`}
            loading="lazy"
          />
        ) : (
          <div className="cover-inner">
            <h3 className="cover-title">{title}</h3>
            <p className="cover-author">{author}</p>
          </div>
        )}
      </div>

      <div className="card-body">
        <h4 className="card-title">{title}</h4>
        <p className="card-author">{author}</p>

        <div className="card-row">
          <span className="price">{formatPrice(price)}</span>
          <span className="chip">{condition}</span>
        </div>

        <div className="card-meta">
          <span>
            {seller}
            {location ? ` \u00B7 ${location}` : ""}
          </span>
          <span>{timeAgo(createdAt)}</span>
        </div>

        <div className="card-actions">
          {!canManage && (
            <button
              type="button"
              className="btn-primary btn-small"
              onClick={() => onOpen(listing)}
              aria-label={`Buy ${title}`}
            >
              Buy
            </button>
          )}
          <button
            type="button"
            className="btn-ghost btn-small"
            onClick={() => onOpen(listing)}
            aria-label={`Open ${title} and check the fair price`}
          >
            Check price
          </button>
          {canManage && (
            <button type="button" className="card-remove" onClick={() => onRemove(listing.id)}>
              Remove
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
