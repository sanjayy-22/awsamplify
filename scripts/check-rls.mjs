// Proves the books table's row level security with three real callers:
// a signed-out visitor, the seller, and a different signed-in user.
// Run against the local stack or a preview deployment only, never production.
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";

const password = process.env.CHECK_PASSWORD;
if (!password) {
  console.error("Set CHECK_PASSWORD to a throwaway password.");
  process.exit(1);
}

async function newUser(tag) {
  const backend = createClientFromEnv();
  const email = `check-${tag}-${Date.now()}@example.com`;
  const signUp = await backend.auth.signUp.email({
    email,
    password,
    name: `Check ${tag}`,
  });
  if (signUp.error) throw new Error(`signUp: ${signUp.error.message}`);
  const signIn = await backend.auth.signIn.email({ email, password });
  if (signIn.error) throw new Error(`signIn: ${signIn.error.message}`);
  console.log("test user:", email);
  return { backend, email };
}

const seller = await newUser("a");
const other = await newUser("b");
const anon = createClientFromEnv();

const inserted = await seller.backend
  .from("books")
  .insert({
    seller_name: "Check A",
    title: "RLS check",
    author: "Nobody",
    price: 10,
    condition: "Good",
  })
  .select()
  .single();
if (inserted.error) {
  throw new Error(`insert: ${inserted.error.code} ${inserted.error.message}`);
}
const rowId = inserted.data.id;

const anonInsert = await anon
  .from("books")
  .insert({ seller_name: "Anon", title: "Should fail", author: "x", price: 1, condition: "Good" })
  .select();
const otherDelete = await other.backend.from("books").delete().eq("id", rowId).select();
const otherUpdate = await other.backend
  .from("books")
  .update({ price: 1 })
  .eq("id", rowId)
  .select();
const survived = await anon.from("books").select("id, price").eq("id", rowId);
const ownerDelete = await seller.backend.from("books").delete().eq("id", rowId).select();
const gone = await anon.from("books").select("id").eq("id", rowId);

const checks = {
  anon_insert_refused: Boolean(anonInsert.error),
  other_user_delete_no_rows: (otherDelete.data ?? []).length === 0,
  other_user_update_no_rows: (otherUpdate.data ?? []).length === 0,
  row_survived_other_user:
    (survived.data ?? []).length === 1 && Number(survived.data[0].price) === 10,
  owner_delete_removed: (ownerDelete.data ?? []).length === 1,
  row_gone: (gone.data ?? []).length === 0,
};

console.log(checks);
const ok = Object.values(checks).every(Boolean);
console.log(ok ? "OK" : "FAIL");
process.exitCode = ok ? 0 : 1;
