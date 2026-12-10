// Adds demo listings for one existing account. Safe to re-run: it skips titles
// that already exist. Never run against production without the owner's go-ahead.
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";

const email = process.env.SEED_EMAIL;
const password = process.env.SEED_PASSWORD;
const seller = process.env.SEED_NAME || "Meera";

if (!email || !password) {
  console.error("Set SEED_EMAIL and SEED_PASSWORD.");
  process.exit(1);
}

const BOOKS = [
  { title: "The Palace of Illusions", author: "Chitra Banerjee Divakaruni", price: 250, condition: "Like new", location: "Coimbatore" },
  { title: "Atomic Habits", author: "James Clear", price: 380, condition: "Like new", location: "Chennai" },
  { title: "Midnight's Children", author: "Salman Rushdie", price: 300, condition: "Good", location: "Madurai" },
  { title: "Educated", author: "Tara Westover", price: 400, condition: "Like new", location: "Bengaluru" },
  { title: "Train to Pakistan", author: "Khushwant Singh", price: 180, condition: "Well read", location: "Chennai" },
  { title: "The Hobbit", author: "J. R. R. Tolkien", price: 350, condition: "Good", location: "Chennai" },
];

const backend = createClientFromEnv();
const signIn = await backend.auth.signIn.email({ email, password });
if (signIn.error) throw new Error(`signIn: ${signIn.error.message}`);

const existing = await backend.from("books").select("title");
if (existing.error) throw new Error(`select: ${existing.error.message}`);
const have = new Set((existing.data ?? []).map((row) => row.title.toLowerCase()));

let added = 0;
for (const book of BOOKS) {
  if (have.has(book.title.toLowerCase())) continue;
  const insert = await backend.from("books").insert({ ...book, seller_name: seller }).select("id");
  if (insert.error) throw new Error(`insert ${book.title}: ${insert.error.code} ${insert.error.message}`);
  added += 1;
  console.log("added:", book.title);
}

console.log(`done: ${added} added, ${have.size} already present`);
