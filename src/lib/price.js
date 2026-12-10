const CONDITION_FACTOR = {
  "Like new": 1.15,
  Good: 1,
  "Well read": 0.8,
};

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function comparableSet(listing, listings) {
  const others = listings.filter((item) => item.id !== listing.id);
  const sameTitle = others.filter(
    (item) => item.title.toLowerCase() === listing.title.toLowerCase(),
  );
  if (sameTitle.length >= 2) return { rows: sameTitle, scope: "of this title" };

  const sameAuthor = others.filter(
    (item) => item.author.toLowerCase() === listing.author.toLowerCase(),
  );
  if (sameAuthor.length >= 2) return { rows: sameAuthor, scope: "by this author" };

  return { rows: others, scope: "on BookBazaar" };
}

/**
 * A transparent fair-price estimate from the listings already on the page.
 * Not a language model: median of comparable asking prices, adjusted for condition.
 */
export function estimatePrice(listing, listings) {
  const { rows, scope } = comparableSet(listing, listings);
  const prices = rows.map((row) => Number(row.price)).filter((price) => price > 0);

  if (prices.length < 3) {
    return {
      verdict: "Not enough data",
      tone: "muted",
      reason: `Only ${prices.length} comparable ${
        prices.length === 1 ? "listing" : "listings"
      } ${scope}, so there is not enough history to judge this price yet.`,
    };
  }

  const factor = CONDITION_FACTOR[listing.condition] ?? 1;
  const fair = Math.round(median(prices) * factor);
  const low = Math.round(fair * 0.85);
  const high = Math.round(fair * 1.15);
  const asking = Number(listing.price);

  let verdict;
  let tone;
  if (asking < low * 0.95) {
    verdict = "Bargain";
    tone = "good";
  } else if (asking <= high) {
    verdict = "Fair price";
    tone = "good";
  } else if (asking <= high * 1.2) {
    verdict = "A little high";
    tone = "warn";
  } else {
    verdict = "Overpriced";
    tone = "bad";
  }

  return {
    verdict,
    tone,
    fair,
    low,
    high,
    sampleSize: prices.length,
    reason: `Based on ${prices.length} comparable ${
      prices.length === 1 ? "listing" : "listings"
    } ${scope}, a ${listing.condition.toLowerCase()} copy usually sells for \u20B9${low} to \u20B9${high}. The asking price is \u20B9${asking}.`,
  };
}
