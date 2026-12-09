import { coverStyle, formatPrice, timeAgo } from "../lib/format.js";

export default function BookCard({ listing }) {
  const { title, author, price, condition, seller, location, createdAt, mine } = listing;

  return (
    <article className="card">
      <div className="cover" style={coverStyle(title)}>
        <span className={mine ? "badge badge-mine" : "badge"}>{mine ? "Yours" : "Listed"}</span>
        <div className="cover-inner">
          <h3 className="cover-title">{title}</h3>
          <p className="cover-author">{author}</p>
        </div>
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
      </div>
    </article>
  );
}
