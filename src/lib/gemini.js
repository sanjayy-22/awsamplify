const KEY_STORAGE = "bookbazaar.geminiKey.v1";
const MODEL = "gemini-2.5-flash";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const VERDICTS = {
  Bargain: "good",
  "Fair price": "good",
  "A little high": "warn",
  Overpriced: "bad",
};

export function loadGeminiKey() {
  try {
    return window.localStorage.getItem(KEY_STORAGE) || "";
  } catch {
    return "";
  }
}

export function saveGeminiKey(key) {
  try {
    window.localStorage.setItem(KEY_STORAGE, key.trim());
  } catch {
    // Private mode: the key works for this page view only.
  }
}

export function clearGeminiKey() {
  try {
    window.localStorage.removeItem(KEY_STORAGE);
  } catch {
    // ignore
  }
}

function describeStatus(status, body) {
  if (status === 400) return "Gemini rejected the request. Check that the key is correct.";
  if (status === 401 || status === 403) {
    return "That key was refused. Create one at aistudio.google.com/apikey and paste it again.";
  }
  if (status === 429) return "Gemini's rate limit for this key is reached. Wait a minute and retry.";
  if (status === 404) return `The model ${MODEL} is not available to this key.`;
  return `Gemini answered HTTP ${status}${body ? `: ${body.slice(0, 120)}` : ""}`;
}

/**
 * Asks Gemini, with the visitor's own key, for a fair-price judgement over the
 * listings already on the page. The key never leaves the browser except to Google.
 */
export async function recommendWithGemini({ key, listing, listings }) {
  const comparables = listings
    .filter((item) => item.id !== listing.id)
    .slice(0, 15)
    .map((item) => `${item.title} by ${item.author} - ${item.condition} - INR ${item.price}`);

  const prompt = [
    "You are pricing second-hand books for an Indian resale marketplace. Prices are in INR.",
    "Judge whether the asking price is fair, using the comparable listings as evidence.",
    "",
    `Book: ${listing.title} by ${listing.author}`,
    `Condition: ${listing.condition}`,
    `Asking price: INR ${listing.price}`,
    listing.description ? `Seller's note: ${listing.description}` : "",
    "",
    "Comparable listings:",
    ...comparables.map((line) => `- ${line}`),
    comparables.length < 3 ? "- (few comparables: say so in the reason)" : "",
    "",
    "Answer with JSON only, no markdown:",
    '{"low": <integer INR>, "fair": <integer INR>, "high": <integer INR>,',
    ' "verdict": "Bargain" | "Fair price" | "A little high" | "Overpriced",',
    ' "reason": "<one or two sentences, mention condition and the comparables>"}',
    "Keep low <= fair <= high. Be conservative: do not invent demand you cannot see.",
  ]
    .filter(Boolean)
    .join("\n");

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 400,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(describeStatus(response.status, body));
  }

  const data = await response.json();
  const text = (data?.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) throw new Error("Gemini returned an empty answer. Try again.");

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Gemini's answer was not valid JSON. Try again.");
  }

  const low = Math.round(Number(parsed.low));
  const fair = Math.round(Number(parsed.fair));
  const high = Math.round(Number(parsed.high));

  if (
    ![low, fair, high].every((value) => Number.isFinite(value) && value > 0) ||
    low > fair ||
    fair > high
  ) {
    throw new Error("Gemini's price range did not make sense. Try again.");
  }

  const verdict = Object.prototype.hasOwnProperty.call(VERDICTS, parsed.verdict)
    ? parsed.verdict
    : "Fair price";

  return {
    source: "gemini",
    low,
    fair,
    high,
    verdict,
    tone: VERDICTS[verdict],
    reason: String(parsed.reason ?? "").slice(0, 400),
  };
}
