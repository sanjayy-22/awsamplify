const COVER_PALETTES = [
  ["#1F4E4A", "#2E7D5B"],
  ["#E8A33D", "#C2410C"],
  ["#1E1B18", "#3C3733"],
  ["#2E7D5B", "#1F4E4A"],
  ["#6B645C", "#1E1B18"],
  ["#C2410C", "#8A2D08"],
  ["#1F4E4A", "#163B38"],
  ["#3C3733", "#1E1B18"],
];

function paletteFor(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 100000;
  }
  return COVER_PALETTES[hash % COVER_PALETTES.length];
}

export function coverStyle(title) {
  const [from, to] = paletteFor(title || "untitled");
  return { backgroundImage: `linear-gradient(145deg, ${from} 0%, ${to} 100%)` };
}

export function formatPrice(price) {
  return `\u20B9${Number(price).toLocaleString("en-IN")}`;
}

export function timeAgo(iso) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}
