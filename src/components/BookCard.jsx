import { coverStyle, formatPrice, timeAgo } from "../lib/format.js";

function statusLabel(listing, canManage) {
  if (listing.status === "sold") return "Sold";
  if (listing.status === "reserved") return "Reserved";
  return canManage ? "Yours" : "Listed";
}

export default function BookCard({
  listing,
  canManage,
  onRemove,
  onOpen,
  isFavourite,
  onToggleFavourite,
}) {
  const { title, author, price, condition, seller, location, createdAt, status, views, photo } =
    listing;

  return (
    <article className={status === "sold" ? "card card-sold" : "card"}>
      <div
        className={photo ? "cover cover-with-photo" : "cover"}
        style={photo ? undefined : coverStyle(title)}
      >
        <button
          type="button"
          className={isFavourite ? "fav fav-on" : "fav"}
          onClick={() => onToggleFavourite(listing)}
          aria-pressed={Boolean(isFavourite)}
          aria-label={isFavourite ? `Remove ${title} from favourites` : `Save ${title} to favourites`}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill={isFavourite ? "currentColor" : "none"}>
            <path
              d="M12 20s-7-4.35-7-9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 15.65 12 20 12 20z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <span
          className={
            status === "sold"
              ? "badge badge-sold"
              : status === "reserved"
                ? "badge badge-reserved"
                : canManage
                  ? "badge badge-mine"
                  : "badge"
          }
        >
          {statusLabel(listing, canManage)}
        </span>

        {photo ? (
          <img className="cover-img" src={photo} alt={`${title} by ${author}`} loading="lazy" />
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
          <span>
            {timeAgo(createdAt)}
            {views > 0 ? ` \u00B7 ${views} view${views === 1 ? "" : "s"}` : ""}
          </span>
        </div>

        <div className="card-actions">
          {!canManage && status === "active" && (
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
