# BookBazaar

A friendly marketplace for second-hand books. Search what people nearby are selling, sign in, and post your own books with a price and condition in under a minute.

**Live app:** https://bookbazaar.amplify.app

Built for the [Amplify Your Ideas](https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae) hackathon with the Agent Toolkit for AWS and AWS Amplify Gen 3.

## What it does

- Search public listings by title, author, seller or description, filter by category, and sort by newest or price
- Browse cards with condition, seller, location, posting age, **view count** and **sold/reserved badges**
- Save ads to **Favourites**, private to your account
- Create an account and sign in with email and password (Amazon Cognito)
- Post a book: title, author, price, category, condition, location, a short description **and a photo of the actual copy**, with inline validation
- Ask Gemini to read the **condition from the photo** ("creasing on the top corner, spine intact") and set the condition field
- Open any listing and ask **"Is this a fair price?"** - a verdict (Bargain / Fair / A little high / Overpriced) with a suggested range, computed from comparable listings and adjusted for condition
- **Buy** a book by sending a request, then negotiate in a private chat with the seller
- Sellers manage their own ads: mark **reserved**, **sold** or **available**, and see every enquiry with its request status
- Sold ads leave the browse grid but stay in "My listings"; removing one is refused by the database for anyone but its owner
- Listings are shared: every visitor sees the same table, not a copy in their browser

## Stack

| Layer | Choice |
|---|---|
| UI | React 19 |
| Build | Vite 7 (static output in `dist/`) |
| Hosting | AWS Amplify Gen 3, `ap-south-1`, deployed from GitHub on push |
| Sign-in | Amazon Cognito (email + password), managed by the backend |
| Data | Amplify Gen 3 managed PostgreSQL (Aurora) behind the Data API |
| Authorization | Postgres row level security, owner-based policies |
| Styling | Plain CSS with design tokens, no UI framework |

The palette is defined once as CSS custom properties in `src/styles.css`:

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#FAF6EF` | page background |
| `--surface` | `#FFFFFF` | header, cards, search bar, modal |
| `--primary` | `#1F4E4A` | brand, main buttons, focus rings |
| `--accent` | `#E8A33D` | prices, floating post button |
| `--ink` | `#1E1B18` | titles and body text |
| `--muted` | `#6B645C` | authors, timestamps, captions |
| `--border` | `#E6DFD2` | card outlines, dividers |
| `--success` | `#2E7D5B` | "Listed" badge |
| `--error` | `#C2410C` | form validation messages |

## Backend

The backend is declared in `amplify.jsonc` and built from SQL migrations in `migrations/`. The app's publishable key ships to the browser, so access is decided by Postgres, not by React:

```sql
-- migrations/20261209152521_create_books_table.sql (abridged)
create table public.books (
  id          bigint generated always as identity primary key,
  owner_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  seller_name text not null,
  title       text not null,
  author      text not null,
  price       integer not null check (price > 0),
  condition   text not null default 'Good',
  location    text,
  description text,
  created_at  timestamptz not null default now()
);

alter table public.books enable row level security;

create policy "books_select_all" on public.books for select
  to anon, authenticated using (true);                 -- anyone can browse
create policy "books_insert_own" on public.books for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "books_update_own" on public.books for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "books_delete_own" on public.books for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select on public.books to anon, authenticated;
grant insert, update, delete on public.books to authenticated;
```

What that means in practice:

- A signed-out visitor can read every listing.
- A signed-in seller can create a row, and the database stamps `owner_id` from their JWT - the browser cannot choose it.
- Updating or deleting someone else's row returns no rows and changes nothing.
- `seller_name` is a display name; `owner_id` is the identity that the policies check.

The browser talks to the Data API through `@aws-amplifygen3/backend-client-js`. The backend URL and publishable key are inlined at build time from `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`, which every Amplify deployment of a backend app receives (see the `define` block in `vite.config.js`).

## Fair-price check: what it is and what it is not

Opening a listing shows a **"Check the fair price"** button. The answer is computed in `src/lib/price.js`:

1. Build a comparable set: other listings with the same title (2 or more), else the same author, else the whole catalogue.
2. Take the median asking price, then adjust for condition (`Like new` x1.15, `Good` x1.0, `Well read` x0.8).
3. A fair band of +/-15% around that figure, and a verdict by comparing the asking price to the band.

It is deliberately **arithmetic**: every number can be traced to listings a visitor can see, it costs nothing per click, and it cannot invent a price.

### Ask Gemini, with your own key

The same sheet offers **"Ask Gemini"**. The visitor pastes a Gemini API key once; it is stored in that browser's `localStorage` and sent only to Google, never to this app's backend. Each click sends the book, its condition, the asking price and up to 15 comparable listings to `gemini-2.5-flash`, which returns a JSON verdict, a price range and a one-sentence reason. Every field is validated before display (`low <= fair <= high`, known verdict), and the local estimate stays one click away if the key is missing, rate-limited or refused.

There is no shared key in the repo and no server route: the app is a static build, so the visitor's own key is what makes the model call possible. That also means the key is only as safe as the page - there are no third-party scripts here, but a key in `localStorage` is readable by any script that ever runs on the origin.

Verified output from the local engine, on production data:

```
Atomic Habits, Like new, asking INR 380
  verdict: Fair price
  range:   INR 303 - 411
  reason:  Based on 8 comparable listings on BookBazaar, a like new copy
           usually sells for INR 303 to INR 411.
  fair:    INR 357
```

Gemini's answer is shown with its own source label, and is validated the same way before display. A verified answer, produced by a visitor's own key on a listing that has a photo:

```
The God of Small Things, Like new, asking INR 320
  verdict: Fair price
  range:   INR 250 - 350
  reason:  An identical copy in Good condition is listed at INR 320, so an
           asking price of INR 320 for this Like new copy with only mild
           shelf wear is fair and well-supported by market comparables.
  source:  From Gemini, using your own API key and the listing photo
```

## OLX-style mechanics

A listing moves through `active -> reserved -> sold`. Browse shows active and reserved ads (reserved carries an amber badge); sold ads leave the grid, keep their photo, and stay visible under **My listings** with a grey badge and a struck-through price. The seller flips the state from the listing sheet - **Reserve**, **Mark as sold**, **Mark as available** - and accepting a buy request moves the book to `reserved` in the same step.

| Mechanism | Where it lives |
|---|---|
| Categories (Fiction, Non-fiction, Academic, Comics, Children) | `books.category`, chips above the grid |
| Saved ads | `favourites (book_id, user_id)`, RLS: you can only see and write your own rows |
| View counts | `record_view(bigint)`, a `security definer` function granted to anon - it bumps `views` without letting a visitor write to another seller's row |
| Sold/reserved | `books.status`, `books.sold_at` |
| Buy request | `purchases`, status `requested -> accepted / declined` |
| Private chat | `messages`, one thread per (book, buyer) |

**What is still not OLX:** no payments or escrow (OLX does not take payment either - money moves off-platform), no ad promotion/bumping, no report-ad moderation queue, no seller ratings, and no location-radius search (there is a location text field and a category filter, not geo). Photos are stored in Postgres as data URLs rather than S3, so a large catalogue would need the S3 upgrade first.

## Buy requests and private chat

Every listing that is not yours offers **Buy** inside its sheet. Buying does not take payment - it:

1. inserts a row in `purchases` (book, buyer, seller, amount, status `requested`), and
2. sends the first message in a private thread, e.g. *"Hi Meera, I would like to buy ... for ₹320. Is it still available?"*

Chat is one thread per **(book, buyer)**. A message row carries `book_id`, `buyer_id`, `sender_id`, `sender_name` and `body`, and row level security decides who can touch it:

```sql
-- read: the buyer of this thread, or the owner of this book
using ((select auth.uid()) = buyer_id
  or exists (select 1 from public.books b
             where b.id = book_id and b.owner_id = (select auth.uid())));

-- write: you are the sender, and you are either the buyer or the book's owner
with check ((select auth.uid()) = sender_id and (...));
```

So a buyer cannot read another buyer's thread, a stranger can read neither, and a seller only reaches threads on their own books. The seller's sheet lists every enquiry on that copy with the purchase status; the buyer sees only theirs. Replies arrive by polling every 5 seconds while the sheet is open, since Amplify Gen 3 has no websocket support.

Verified with two real accounts (`meera@...` selling, `arun@...` buying): the buyer sent a request, the seller saw it under **Enquiries**, replied, and the buyer saw the reply in the same thread.

## Photos and condition read from the picture

Sellers attach a photo of the copy they are selling. The browser resizes it to 560 px and re-encodes it as JPEG (`src/lib/images.js`), typically 15-60 KB, and the data URL is stored in `books.photo` (capped at 400 KB by a check constraint). Cards and the detail sheet render it instead of the generated cover.

**"AI: read the condition from this photo"** sends that image to Gemini with a prompt that asks only for visible evidence - cover shine, creases, edge and corner wear, spine, staining, annotations - and returns one of the three condition labels plus a one-sentence note. The Condition field is set from the answer, and the note is shown under the photo. The price check later attaches the same image, so a verdict can distinguish "the label says Good" from "the photo shows a crease".

**Why a data URL and not S3:** Amplify Gen 3 has no file-storage commands, only an `s3` integration for an existing bucket, and a browser upload to S3 needs a presigned URL from server code - which a static build does not have. A data URL keeps the whole flow in the Data API at the cost of page weight: every listing's photo travels with the rows. At this catalogue size that is a few hundred kilobytes; a real marketplace would move photos to S3 with presigned uploads and store only the object key.

### Why no LLM in the first version

Amazon Bedrock is the intended home for this feature (no API key, IAM role, `bedrock` integration in Amplify Gen 3), but this project's account refuses every invocation at the service level:

```
converse      -> ValidationException: Operation not allowed
invoke-model  -> ValidationException: Operation not allowed
```

Verified at `root`, in `ap-south-1` and `us-east-1`, for chat models and embeddings, with CloudTrail recording `errorCode: ValidationException` (not IAM `AccessDenied`). The model-access page is retired and models are meant to enable on first invoke, so this is an account/plan gate, not a code or policy mistake.

The upgrade path is a single function: send the same comparable set to a model and let it write the explanation, keeping the arithmetic as a guardrail so the model cannot return a number that contradicts the data. That needs either Bedrock invocations enabled on the account, or another provider's key held server-side in a Node route.

## Seeding demo listings

`scripts/seed-demo.mjs` signs in as one account and inserts a handful of listings, skipping titles that already exist. It reads `AMPLIFY_BACKEND_URL`, `AMPLIFY_BACKEND_PUBLISHABLE_KEY`, `SEED_EMAIL`, `SEED_PASSWORD` and `SEED_NAME` from the environment. Point it at the local stack with `http://localhost:3001` and `hpk_v1.local`, or at a deployment using the variables from `aws amplifygen3 deployment get --output json`. Never run it against production without the owner's go-ahead.

## Run it locally

Requires Node.js 22.12 or later and Docker running, because the backend is a local PostgreSQL stack.

```bash
npm install
aws amplifygen3 local run
```

`local run` starts the local backend (Postgres, sign-in, Data API), applies the migrations, sets `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` for the dev server, and serves the site. Open the URL it prints, usually http://localhost:5173.

Auth email in local development goes to the bundled Mailpit inbox rather than a real address.

To build the frontend only:

```bash
npm run build     # production build into dist/
```

Without `local run`, a plain `npm run dev` has no backend URL and the page shows a connection error by design.

## Project structure

```
index.html
amplify.jsonc              app config: name, deploy pipeline, backend auth
migrations/                every table, grant, RLS policy and index
src/
  App.jsx                  page state: session, listings, search, sort
  components/
    Header.jsx             brand, search field, sell button, account
    AccountMenu.jsx        signed-in menu and "my listings"
    SignInModal.jsx        sign in and create account
    BookCard.jsx           one listing, with "remove" for its owner
    PostBookModal.jsx      post form with validation
  data/seed.js             condition options
  lib/
    backend.js             one memoized Data API/auth client
    auth.js                session, sign in, sign up, error messages
    books.js               list, create and delete listings
    format.js              price, relative time, deterministic cover art
  styles.css               design tokens and all component styles
docs/
  hackathon-evidence.md    Agent Toolkit skill install and deployment proof
```

## Deploy

Pushing to `main` deploys production from GitHub. The CLI can also deploy the working tree:

```bash
aws amplifygen3 deploy                 # preview environment
aws amplifygen3 deploy -e production   # production
```

`amplify.jsonc` sets the pipeline: `npm ci` install, `npm run build`, publish `dist`. A deployment applies any migration that has not run yet, so schema changes ship with the code that needs them.

## Limitations and next steps

- No email verification: sign-up signs the user in immediately (the backend default). Before a real launch, set `backend.auth.emailAndPassword.requireEmailVerification` to `true`.
- No book cover images, messaging, or payments. `condition`, `location` and `description` are plain columns, so adding images means a storage bucket and an `image_url` column.
- Search and sort run in the browser over the fetched rows. Fine at hackathon scale; a larger catalogue would move them into Postgres (`ilike`, indexes, paging).
- Auth email uses the platform's shared sender, which is capped per day; a launch would move to the app's own SMTP via SES.

## License

MIT

## Chats screen

Chat is its own screen, reached from the chat icon in the header (with an unread badge) or **Chats** in the account menu, never from inside an ad. The ad sheet keeps only the actions: **Buy**, **Message seller**, **Save**, and for the owner **Reserve / Mark as sold / Open chats**.

- The list is WhatsApp-style: one row per conversation with the other party, the book, the last line, a timestamp and an unread dot.
- Opening a row shows the thread with a book link at the top; owners additionally see the ad state, the purchase status and **Accept / Decline** for a requested purchase.
- Unread state is tracked per conversation in `localStorage` (`bookbazaar.chatSeen.v1`), refreshed alongside the 5-second poll.
- Buying from an ad creates the request and the first message, then takes the buyer straight into that conversation.
- Accepting a request sets the purchase to `accepted` and the book to `reserved`; declining leaves the book active.
