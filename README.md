# BookBazaar

A friendly marketplace for second-hand books. Search what people nearby are selling, and post your own books with a price and condition in under a minute.

**Live app:** https://bookbazaar.amplify.app

Built for the [Amplify Your Ideas](https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae) hackathon with the Agent Toolkit for AWS and AWS Amplify Gen 3.

## What it does

- Search listings by title, author, seller or description
- Browse book cards with condition, seller, location and how long ago it was listed
- Sort by newest or by price
- Post a book: title, author, price, condition, location and a short description, with inline validation
- Account menu that remembers your display name and shows only your listings
- Listings persist in the browser, so a refresh or a new tab keeps them

## Stack

| Layer | Choice |
|---|---|
| UI | React 19 |
| Build | Vite 7 (static output in `dist/`) |
| Hosting | AWS Amplify Gen 3, `ap-south-1` |
| Styling | Plain CSS with design tokens, no UI framework |
| Storage | `localStorage` (see Limitations) |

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

## Run it locally

Requires Node.js 22.12 or later.

```bash
npm install
npm run dev
```

Then open the URL Vite prints, usually http://localhost:5173.

```bash
npm run build     # production build into dist/
npm run preview   # serve the production build locally
```

## Project structure

```
index.html
amplify.jsonc              Amplify Gen 3 app config and build commands
src/
  App.jsx                  page state: search, sort, listings, account
  components/
    Header.jsx             brand, search field, sell button, account
    AccountMenu.jsx        display name and "my listings"
    BookCard.jsx           one listing
    PostBookModal.jsx      post form with validation
  data/seed.js             nine sample listings and condition options
  lib/format.js            price, relative time, deterministic cover art
  lib/storage.js           localStorage load/save helpers
  styles.css               design tokens and all component styles
docs/
  hackathon-evidence.md    Agent Toolkit skill install and deployment proof
```

## Deploy

The app is configured for AWS Amplify Gen 3. With AWS CLI v2.43 or later and a signed-in profile:

```bash
aws amplifygen3 deploy                 # preview environment
aws amplifygen3 deploy -e production   # production
```

`amplify.jsonc` sets the pipeline: `npm ci` install, `npm run build`, publish `dist`.

## Limitations

Listings and the display name are stored in `localStorage`, so each browser has its own list. Two visitors never see each other's books, and there is no real sign-in. This is deliberate for the first hosting-only deploy.

Next step is Amazon Cognito for accounts plus a shared DynamoDB table for listings, so a posted book appears for everyone and only its owner can edit it.

## License

MIT
