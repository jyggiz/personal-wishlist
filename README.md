# Family Wishlist PWA

A private shared wishlist for two people — Timur and Dinara. Mobile-first installable PWA deployed on Netlify, with real Web Push notifications when a new wish is added.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
  - [Data Model](#data-model)
  - [Blob Storage Layout](#blob-storage-layout)
  - [Auth Design](#auth-design)
  - [Secret Reservation Design](#secret-reservation-design)
  - [Web Push Flow](#web-push-flow)
- [Project Structure](#project-structure)
- [Local Development](#local-development)
- [Environment Variables](#environment-variables)
- [Deployment (Netlify)](#deployment-netlify)
- [Web Push Setup](#web-push-setup)
- [PWA Icon Regeneration](#pwa-icon-regeneration)
- [API Reference](#api-reference)
- [Routes](#routes)

---

## Features

- **Two-user wishlist** — each person manages their own list (title required; description, price+currency, link, photo, and "desired-by" date are optional)
- **Partner view** — each person can browse the other's wishlist
- **Secret reservations** — on the partner's list you can mark an item as *reserved* or *bought*; the owner never sees this (gift coordination without spoilers)
- **Owner fulfillment** — owners can mark their own items as fulfilled/archived once received
- **Photo upload** — images are client-side compressed via `<canvas>` before upload; stored in Netlify Blobs; served without auth via unguessable UUID
- **Web Push notifications** — when you add a wish, your partner receives a real system notification on their phone (works on installed PWA, iOS 16.4+ and Android)
- **Light / dark / system theme** — CSS variables, follows OS preference by default, persisted in `localStorage`
- **Installable PWA** — offline shell, home screen install on iOS and Android, manifest icons
- **Never-expiring session** — HMAC-signed token in `localStorage`, one logout button in Profile

---

## Tech Stack

| Concern | Choice | Notes |
|---|---|---|
| Frontend | React 18 + Vite + TypeScript | |
| Routing | react-router-dom v6 | 4 bottom-tab routes + detail/edit routes |
| Styling | Plain CSS variables | Zero UI library; light/dark theming |
| PWA | vite-plugin-pwa (`injectManifest`) | Custom `sw.ts` for push event handling |
| Service Worker | Workbox (via vite-plugin-pwa) | Precache + SPA navigation fallback |
| Backend | Netlify Functions (Node/TypeScript) | Serverless, same deploy as frontend |
| Storage | Netlify Blobs | Items, images, reservations, push subs — no external DB |
| Push | web-push + VAPID | Native Web Push to installed PWA |
| Image processing | Browser `<canvas>` | Resize + compress before upload; no server-side processing |
| Local dev | Netlify CLI (`netlify dev`) | Runs Vite + Functions + Blobs sandbox together |

---

## Architecture

### Data Model

```ts
type User = 'timur' | 'dinara';

interface Item {
  id: string;          // crypto.randomUUID()
  owner: User;
  title: string;       // required
  description?: string;
  price?: number;
  currency?: string;   // e.g. 'USD', 'EUR', 'KZT'
  link?: string;
  imageId?: string;    // UUID key into the 'images' blob store
  desiredBy?: string;  // ISO date string the owner wants it by
  createdAt: string;   // ISO timestamp, set by the server
  fulfilled?: boolean; // owner archived/received it
  reservation?: Reservation | null; // only present for partner view, never for owner
}

interface Reservation {
  by: User;
  status: 'reserved' | 'bought';
  updatedAt: string;
}
```

### Blob Storage Layout

Netlify Blobs is used as the database. Four named stores are used, each with a single writer per key to avoid race conditions:

| Store | Key | Value | Writer |
|---|---|---|---|
| `items` | `timur` / `dinara` | `Item[]` | Only the owner |
| `reservations` | `timur` / `dinara` | `{ [itemId]: Reservation }` | Only the *partner* (gifter) |
| `images` | `<uuid>` | Raw binary (JPEG/PNG/WebP) + content-type metadata | Write-once on upload |
| `push` | `timur` / `dinara` | `PushSubscription[]` (supports multiple devices) | Device owner |

Because each key has exactly one writer, two simultaneous writes to different users never conflict.

### Auth Design

Credentials for both users are stored as Netlify environment variables (`TIMUR_USERNAME`, `TIMUR_PASSWORD`, etc.). The `POST /api/login` function validates them and returns a session token.

The token format is `base64url(payload).HMAC-SHA256(payload, SESSION_SECRET)` — no JWT library, no expiry. It is stored in `localStorage` and sent as `Authorization: Bearer <token>` on every API request. The `requireUser()` helper in `auth.ts` verifies the signature with `timingSafeEqual` and returns the user, or `null` for 401.

This is appropriate for a private 2-person family app, not for a public service.

### Secret Reservation Design

The core privacy guarantee: **an owner can never see reservations on their own items**.

- Reservations for owner `X`'s items are stored in `reservations[X]`, written only by `X`'s partner.
- When `GET /api/items?owner=timur` is called:
  - If the caller *is* `timur` → the `reservation` field is stripped from every item before returning.
  - If the caller is *not* `timur` (i.e. Dinara) → `reservations['timur']` is merged in, so Dinara sees each item's reservation status.
- The same logic applies to single-item `GET /api/items?id=<id>`.

This means: even if the frontend accidentally displayed the reservation, it would be `undefined`. The secrecy is enforced in the backend response, not just the UI.

### Web Push Flow

1. **VAPID keys** are generated once and stored in environment variables (see [Web Push Setup](#web-push-setup)).
2. In **Profile**, the notifications toggle calls `Notification.requestPermission()`, then `pushManager.subscribe({ applicationServerKey })`, then `POST /api/subscribe` to store the subscription in `push[user]`.
3. When a user creates an item, `POST /api/items` calls `sendPushToUser(partner, { title, body, url })` fire-and-forget.
4. The service worker (`src/sw.ts`) listens for `push` events and calls `self.registration.showNotification(...)`.
5. On `notificationclick`, the SW focuses an existing `/partner` tab or opens a new one.
6. Dead subscriptions (HTTP 410/404 from the push server) are pruned automatically after each send.

**iOS caveat:** Web Push only works when the PWA is installed to the Home Screen. The notifications toggle in Profile detects `navigator.standalone` and shows a hint if not installed.

---

## Project Structure

```
.
├── netlify.toml                  Build config + SPA redirect rule
├── vite.config.ts                Vite + vite-plugin-pwa (injectManifest)
├── package.json
├── .env.example                  Template for required environment variables
├── docs/
│   └── PLAN.md                   Full implementation plan + phase history
│
├── netlify/
│   └── functions/
│       ├── _shared/
│       │   ├── auth.ts           requireUser(), createToken(), verifyToken()
│       │   ├── blobs.ts          Typed helpers for each Netlify Blobs store
│       │   ├── model.ts          Server-side User/Item/Reservation types + helpers
│       │   └── push.ts           sendPushToUser() via web-push, prunes dead subs
│       ├── login.ts              POST /api/login
│       ├── items.ts              GET/POST/PUT/DELETE /api/items
│       ├── upload.ts             POST /api/upload (stores image blob)
│       ├── image.ts              GET /api/image?id= (serves image, no auth)
│       ├── reserve.ts            POST/DELETE /api/reserve (partner writes reservation)
│       └── subscribe.ts          POST/DELETE /api/subscribe (push subscription mgmt)
│
├── public/
│   ├── favicon.ico
│   ├── icon.svg                  Source SVG for icon generation
│   ├── pwa-64x64.png
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   ├── maskable-icon-512x512.png
│   └── apple-touch-icon-180x180.png
│
└── src/
    ├── main.tsx                  App entry, registers SW
    ├── App.tsx                   Router + Auth/Theme providers + route tree
    ├── types.ts                  Shared frontend types (Item, Reservation, User)
    ├── vite-env.d.ts
    │
    ├── api/
    │   └── client.ts             fetch() wrapper that injects Authorization header
    │
    ├── context/
    │   ├── AuthContext.tsx        login/logout, token persistence, current user
    │   └── ThemeContext.tsx       'light' | 'dark' | 'system' + matchMedia detection
    │
    ├── hooks/
    │   ├── useItems.ts            load/create/update/delete items + partner list
    │   └── useNotifications.ts   push permission, subscribe/unsubscribe, iOS hint
    │
    ├── lib/
    │   └── image.ts              canvas compression, uploadImage(), imageUrl() helper
    │
    ├── pages/
    │   ├── LoginPage.tsx
    │   ├── MyWishlistPage.tsx     Owner's item grid
    │   ├── PartnerWishlistPage.tsx Partner's grid + reserve/bought controls
    │   ├── AddEditItemPage.tsx    Shared add + edit form
    │   ├── ItemDetailPage.tsx     Full item detail + edit/delete (owner)
    │   └── ProfilePage.tsx        Theme toggle, notifications toggle, sign out
    │
    ├── components/
    │   ├── BottomNav.tsx          4-tab nav: My list · Partner · Add · Profile
    │   ├── ItemCard.tsx           Card with cropped image + title, links to detail
    │   ├── ItemForm.tsx           Full item form (photo + all optional fields)
    │   ├── ReserveControls.tsx    Reserve / mark-bought (partner view only)
    │   └── ProtectedRoute.tsx     Redirects unauthenticated users to /login
    │
    ├── sw.ts                     Custom service worker (compiled separately)
    │                               Workbox precache + push handler + notificationclick
    │
    └── styles/
        ├── theme.css             CSS variables for light and dark themes
        └── app.css               Mobile-first layout
```

---

## Local Development

### Prerequisites

- Node.js 20+
- Netlify CLI (used for the local dev server): `npm install -g netlify-cli`

### Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy the environment template and fill it in:
   ```bash
   cp .env.example .env
   ```
   See [Environment Variables](#environment-variables) for what each value does.

3. Start the development server:
   ```bash
   npx netlify dev
   # or: npm run netlify
   ```
   This runs Vite (frontend), Netlify Functions (API), and the Blobs sandbox all together. Open the URL it prints — typically **http://localhost:8888**.

> **Why not `npm run dev`?** Plain Vite only serves the frontend. Any call to `/api/*` will 404 because the Functions aren't running. Always use `netlify dev` when you need the full stack.

### Type-check and build locally

```bash
npm run build      # tsc --noEmit + vite build → dist/
npm run preview    # serve the production build locally
```

---

## Environment Variables

Copy `.env.example` to `.env` for local development. The same variables must be set in the Netlify dashboard for production (Site settings → Environment variables).

| Variable | Description |
|---|---|
| `TIMUR_USERNAME` | Login username for Timur (e.g. `timur`) |
| `TIMUR_PASSWORD` | Login password for Timur |
| `DINARA_USERNAME` | Login username for Dinara (e.g. `dinara`) |
| `DINARA_PASSWORD` | Login password for Dinara |
| `SESSION_SECRET` | Long random string used to sign session tokens. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `VAPID_PUBLIC_KEY` | VAPID public key for Web Push (see [Web Push Setup](#web-push-setup)) |
| `VAPID_PRIVATE_KEY` | VAPID private key for Web Push |
| `VAPID_SUBJECT` | Contact URI for the push server, e.g. `mailto:you@example.com` |
| `VITE_VAPID_PUBLIC_KEY` | Same value as `VAPID_PUBLIC_KEY` — exposed to the browser at build time for `pushManager.subscribe()` |

`VAPID_PUBLIC_KEY` is used server-side (by `web-push`); `VITE_VAPID_PUBLIC_KEY` is the same value but prefixed `VITE_` so Vite embeds it in the client bundle at build time. They must match.

---

## Deployment (Netlify)

### First deploy

1. Push the repository to GitHub (or GitLab/Bitbucket).
2. In the Netlify dashboard: **Add new site → Import an existing project**.
3. Select the repository. Netlify will read `netlify.toml` automatically:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions`
   - Node version: 20
4. Under **Site settings → Environment variables**, add all variables from `.env.example` with production values.
5. Netlify Blobs is available automatically to any deployed site — no extra configuration needed.
6. Trigger a deploy. The site will be live at `https://<your-site>.netlify.app`.

### Subsequent deploys

Push to the main branch. Netlify auto-deploys on every push.

### Netlify Blobs in production

Blobs persist between deploys and are scoped to the site. Data is retained indefinitely until explicitly deleted. There is no size limit for the free tier on a private site of this scale.

---

## Web Push Setup

This is a one-time setup per deployment.

### 1. Generate VAPID keys

```bash
npm run vapid
# outputs: Public Key: <...> and Private Key: <...>
```

Or directly: `npx web-push generate-vapid-keys`

### 2. Set environment variables

Add to `.env` (local) and to Netlify environment variables (production):

```
VAPID_PUBLIC_KEY=<public key from above>
VAPID_PRIVATE_KEY=<private key from above>
VAPID_SUBJECT=mailto:your@email.com
VITE_VAPID_PUBLIC_KEY=<same public key>
```

`VITE_VAPID_PUBLIC_KEY` must be the same value as `VAPID_PUBLIC_KEY`. It is embedded in the client bundle at build time for the browser's `pushManager.subscribe()` call.

### 3. Rebuild and redeploy

After adding the variables, trigger a new deploy so `VITE_VAPID_PUBLIC_KEY` is embedded in the built JS.

### 4. Enable notifications in the app

In Profile → Notifications: tap the toggle. The browser will request permission. Once granted, the device is registered and will receive push notifications when the other person adds a wish.

### iOS requirements

On iOS, Web Push only works when the app is installed to the Home Screen (Add to Home Screen → Open as standalone). Safari's in-browser PWA does not receive push. The notifications toggle in Profile detects this and shows a hint.

---

## PWA Icon Regeneration

Icons are pre-generated in `public/`. To regenerate them from a new source SVG:

```bash
npm run icons
# runs: pwa-assets-generator --preset minimal public/icon.svg
```

This produces `pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`, and `apple-touch-icon-180x180.png` in `public/`.

---

## API Reference

All endpoints are Netlify Functions mounted at `/api/*`. Authenticated endpoints require `Authorization: Bearer <token>`.

### `POST /api/login`

No auth required.

Request body:
```json
{ "username": "timur", "password": "..." }
```

Response `200`:
```json
{ "token": "<signed token>", "user": "timur" }
```

Response `401`: wrong credentials.

---

### `GET /api/items`

Auth required.

Query params:
- `?owner=timur|dinara` — list that user's items. Defaults to the caller.
- `?id=<uuid>` — fetch a single item by ID.

When fetching another user's list, `reservation` is merged into each item.
When fetching your own list, `reservation` is stripped (secrecy guarantee).

---

### `POST /api/items`

Auth required. Creates an item for the caller. Fires a Web Push to the partner.

Request body: `ItemInput` (see `src/types.ts`). `title` is required.

Response `201`: the created `Item`.

---

### `PUT /api/items?id=<uuid>`

Auth required. Updates the caller's own item (partial patch). Cleans up replaced image blobs.

---

### `DELETE /api/items?id=<uuid>`

Auth required. Deletes the caller's own item, its image blob (if any), and any reservation.

Response `204`.

---

### `POST /api/upload`

Auth required. Accepts raw binary body (image). Stores in `images` blob with content-type metadata. Returns `{ imageId }`.

---

### `GET /api/image?id=<uuid>`

**No auth required.** Serves the raw image binary with correct content-type. Access relies on the unguessable UUID — `<img src>` tags cannot send a Bearer token.

---

### `POST /api/reserve`

Auth required. Creates or updates a reservation on another user's item.

Request body:
```json
{ "itemId": "<uuid>", "status": "reserved" | "bought" }
```

Rejects if you try to reserve your own item.

### `DELETE /api/reserve?itemId=<uuid>`

Auth required. Removes a reservation.

---

### `POST /api/subscribe`

Auth required. Upserts a `PushSubscription` object (from `pushManager.subscribe()`) into the `push[user]` blob.

Request body: a `PushSubscription` JSON object.

### `DELETE /api/subscribe`

Auth required. Removes a push subscription by endpoint.

Request body: `{ "endpoint": "<subscription endpoint>" }`

---

## Routes

| Path | Page | Notes |
|---|---|---|
| `/login` | LoginPage | Public |
| `/` | MyWishlistPage | Owner's item grid |
| `/partner` | PartnerWishlistPage | Partner's items + reserve controls |
| `/add` | AddEditItemPage | Add new item |
| `/item/:id` | ItemDetailPage | Full item detail |
| `/item/:id/edit` | AddEditItemPage | Edit existing item |
| `/profile` | ProfilePage | Theme, notifications, sign out |
| `*` | → `/` | Catch-all redirect |

All routes except `/login` require authentication. The SPA fallback in `netlify.toml` (`/* → /index.html 200`) ensures deep-link navigation works after a hard refresh.
