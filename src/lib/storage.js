const LISTINGS_KEY = "bookbazaar.listings.v1";
const PROFILE_KEY = "bookbazaar.profile.v1";

function read(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode, quota). The app still works in-memory.
  }
}

export function loadListings(fallback) {
  const stored = read(LISTINGS_KEY);
  return Array.isArray(stored) ? stored : fallback;
}

export function saveListings(listings) {
  write(LISTINGS_KEY, listings);
}

export function loadProfile() {
  const profile = read(PROFILE_KEY);
  return profile && typeof profile.name === "string" ? profile : null;
}

export function saveProfile(profile) {
  write(PROFILE_KEY, profile);
}

export function clearProfile() {
  try {
    window.localStorage.removeItem(PROFILE_KEY);
  } catch {
    // ignore
  }
}
