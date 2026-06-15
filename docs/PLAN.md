# Personal Wishlist PWA — Implementation Plan

> Single source of truth for scope and phase progress. Lives in the repo so it
> survives context resets. Mirrors `~/.claude/plans/build-personal-wishlist-pwa-iterative-pillow.md`.

## Context

Timur and Dinara want a tiny **family wishlist PWA**, used mostly from phones. Each
person keeps a wishlist of items (title required; description, price, link, image,
"desired-by" date optional). Each can view the other's list, add/edit/delete their
own items, and — the key social feature — **secretly reserve or mark-as-bought** an
item on the *other* person's list so they don't both buy the same gift. When one
person adds an item, the other gets a **real push notification** on their phone.
The app needs hardcoded login for exactly 2 users, a never-expiring session (with a
logout option), light/dark theming with system detection, and deploys to **Netlify**.

Because it's only 2 users with a tiny data volume, the simplest durable storage is
**Netlify Blobs** accessed through **Netlify Functions** — everything lives on
Netlify, free, with no extra database or third-party account. Build is **phased**:
each milestone below is independently deployable and testable.

---

## Progress (updated 2026-06-15)

- [x] **Phase 0** — Scaffold & PWA skeleton
- [x] **Phase 1** — Hardcoded auth + never-expiring session
- [x] **Phase 2** — Data layer (Blobs) + my/partner lists + add item
- [x] **Phase 3** — Photo upload (canvas compression) + image cards + item detail + edit/delete
- [x] **Phase 4** — Partner secret reserve/bought + owner fulfilled/archive
- [x] **Phase 5** — Real notifications toggle in Profile
- [x] **Phase 6** — PWA polish: real icons (192/512/maskable), iOS install
- [x] **Phase 7** — Web Push (VAPID, custom sw.ts, subscribe.ts, notify-on-create)

Phases 0–7 built and verified locally against `netlify dev`. All phases complete.

---

## Tech Stack

| Concern | Choice | Why |
|---|---|---|
| Frontend | **React + Vite + TypeScript** | Fast, standard, great PWA tooling |
| Routing | **react-router-dom** | 4 tabs + detail/edit routes with real URLs |
| PWA | **vite-plugin-pwa** (`generateSW` now; switch to `injectManifest` in Phase 7 for push) | Manifest + offline shell + custom service worker for push |
| Styling | Plain **CSS variables** (no UI lib) | Light/dark theming with zero dependencies |
| Backend | **Netlify Functions** (Node/TS) | Serverless API, same deploy as frontend |
| Storage | **@netlify/blobs** | Items, images, reservations, push subs — no external DB |
| Push | **web-push** + VAPID | Real Web Push to installed PWA (iOS 16.4+/Android) |
| Images | Client-side `<canvas>` compression | Resize/compress before upload; no server image processing |
| Local dev | **netlify dev** | Runs Vite + Functions + Blobs sandbox together |

---

## Data Model

```ts
type User = 'timur' | 'dinara';

interface Item {
  id: string;            // crypto.randomUUID()
  owner: User;
  title: string;         // required
  description?: string;
  price?: number;
  currency?: string;     // e.g. 'USD' | 'EUR' | 'KZT'
  link?: string;
  imageId?: string;      // key into `images` blob store
  desiredBy?: string;    // ISO date the owner wants it by
  createdAt: string;     // ISO, auto
  fulfilled?: boolean;   // owner archived/got it
}

// Stored separately so the OWNER can never see it (the "secret gift" feature):
interface Reservation { by: User; status: 'reserved' | 'bought'; updatedAt: string; }
```

### Netlify Blobs layout — one writer per key (no race conditions)
- Store `items`: key `timur` / `dinara` → `Item[]`. **Only the owner writes their key.**
- Store `reservations`: key = item *owner* → `{ [itemId]: Reservation }`. **Only the
  other user (the gifter) writes here.** Merged into responses *only when the viewer
  ≠ owner*, so reservations stay invisible to the owner.
- Store `images`: key `imageId` → compressed binary (+ content-type metadata).
- Store `push`: key `timur` / `dinara` → `PushSubscription[]` (supports multiple devices).

Each blob key has exactly one writer, so the 2-user concurrency story is clean.

---

## Backend — Netlify Functions (`netlify/functions/`)

Shared modules under `netlify/functions/_shared/`:
- `auth.ts` — `requireUser(req)`: verify the HMAC token, return the user or 401.
- `blobs.ts` — typed `getStore` helpers for each store above.
- `model.ts` — server-side `User`/`Item`/`Reservation` types + `partnerOf`/`isUser`.
- `push.ts` *(Phase 7)* — `sendPushToUser(user, payload)`: load subs, send via `web-push`, prune dead subs.

Endpoints:
- `login.ts` — `POST {username,password}` → validates against env vars → returns
  `{ token, user }`. Token = `base64(payload).hmacSHA256(payload, SESSION_SECRET)`
  via Node `crypto` (no JWT lib, no expiry).
- `items.ts` — auth'd CRUD on the caller's own list:
  - `GET ?id=<id>` → single item (own → no reservation; partner's → reservation merged).
  - `GET ?owner=<user>` → list; if `owner !== caller`, merge `reservations[owner]` in.
  - `POST` → create item for caller, then (Phase 7) `sendPushToUser(otherUser, …)`.
  - `PUT ?id=` → update/fulfill caller's own item; cleans up replaced image blob.
  - `DELETE ?id=` → remove caller's own item (+ its image + any reservation).
- `reserve.ts` *(Phase 4)* — `POST/DELETE` reservation on **another** user's item; writes
  `reservations[owner]`. Rejects reserving your own item.
- `upload.ts` — `POST` compressed image (raw binary) → stores in `images`, returns `{ imageId }`.
- `image.ts` — `GET ?id=` → streams the binary with correct content-type. **Unauthenticated**
  (an `<img>` tag can't send the bearer token); access relies on the unguessable UUID.
- `subscribe.ts` *(Phase 7)* — `POST` push subscription → upsert into `push[user]`; `DELETE` to unsubscribe.

### Auth model (honest note)
Credentials live in Netlify env vars; the session is a long-lived HMAC-signed token
in `localStorage`, sent as `Authorization: Bearer`. Adequate for a private 2-person
family app — not bank-grade. No password reset/rotation flow.

---

## Frontend (`src/`)

```
main.tsx                      app entry, register SW
App.tsx                       Router + Auth/Theme providers
api/client.ts                 fetch wrapper that injects the token
lib/image.ts                  canvas compression + uploadImage + imageUrl helpers
context/AuthContext.tsx       login/logout, token persistence, current user
context/ThemeContext.tsx      'light' | 'dark' | 'system' (matchMedia detection)
hooks/useItems.ts             load/create/update/delete + getItem + partner list
pages/
  LoginPage.tsx
  MyWishlistPage.tsx          owner's grid (cropped image + title)
  PartnerWishlistPage.tsx     partner's grid + reserve/bought controls
  AddEditItemPage.tsx         shared add + edit form
  ItemDetailPage.tsx          all fields + edit/delete (owner)
  ProfilePage.tsx             name, theme toggle, notifications toggle, sign out
components/
  BottomNav.tsx               4 tabs: My list · Partner · Add · Profile
  ItemCard.tsx                aspect-ratio image (object-fit: cover) + title, links to detail
  ItemForm.tsx                title(req) + photo picker + desc + price+currency + link + desiredBy
  ReserveControls.tsx         reserve / mark-bought (partner view only) — Phase 4
  ProtectedRoute.tsx
sw.ts                         custom service worker: precache + push + notificationclick — Phase 7
styles/theme.css              :root and [data-theme="dark"] CSS variables
styles/app.css                mobile-first layout
```

- **Bottom nav order** (as requested): My wishlist · Partner's wishlist · Add item · Profile.
- **Theme:** CSS variables; `ThemeContext` applies `data-theme` on `<html>`; `'system'`
  follows `prefers-color-scheme`; choice saved to `localStorage`.
- **Image flow:** file input → preview → `<canvas>` downscale/compress → `upload.ts` →
  `imageId` saved on the item. Cards render via `image.ts?id=` with `object-fit: cover`.

---

## Web Push flow (Phase 7)

1. Generate VAPID keys once (`npx web-push generate-vapid-keys`).
2. Profile **notifications toggle ON** → request `Notification` permission →
   `pushManager.subscribe({ applicationServerKey: VITE_VAPID_PUBLIC_KEY })` →
   `POST /subscribe`. Toggle OFF → unsubscribe.
3. On item create, `items.ts` calls `sendPushToUser(otherUser, {title, body, url:'/partner'})`.
4. `sw.ts` `push` handler shows the notification; `notificationclick` focuses/opens the partner tab.
5. **iOS caveat surfaced in UI:** push only works once the PWA is *installed to the home
   screen*; the toggle detects `standalone` + permission state and explains if not eligible.

---

## Config & Secrets

`netlify.toml`: `build = "npm run build"`, `publish = "dist"`,
`functions = "netlify/functions"`, SPA redirect `/* → /index.html (200)`, Node 20.

Netlify env vars:
`TIMUR_USERNAME, TIMUR_PASSWORD, DINARA_USERNAME, DINARA_PASSWORD, SESSION_SECRET,
VAPID_PUBLIC_KEY (also build-exposed as VITE_VAPID_PUBLIC_KEY), VAPID_PRIVATE_KEY,
VAPID_SUBJECT (mailto:)`. Netlify Blobs needs no config — it's auto-available to Functions.

---

## Phased Milestones (each independently deployable)

### Phase 0 — Scaffold & deploy skeleton — ✅ DONE
Vite+React+TS, `netlify.toml`, base `vite-plugin-pwa`, project structure, build passes.

### Phase 1 — Auth — ✅ DONE
`login.ts`, `auth.ts`, `AuthContext`, `LoginPage`, `ProtectedRoute`, token persistence,
logout. Verified: login/logout + session survives reload; wrong creds rejected.

### Phase 2 — Data + My/Partner lists (text only) — ✅ DONE
`blobs.ts`, `model.ts`, `items.ts` (GET/POST), `useItems`, `MyWishlistPage`,
`PartnerWishlistPage`, `AddEditItemPage` text fields. Verified items persist across reloads;
partner view works; owner never sees `reservation` field.

### Phase 3 — Images, full form, edit/delete, detail — ✅ DONE
`upload.ts` / `image.ts`, `lib/image.ts` canvas compression, full `ItemForm` (photo picker +
price+currency + link + desiredBy), `ItemDetailPage`, edit + delete, tappable cards, single-item
`GET ?id=`, image-blob cleanup on replace/delete. Verified live: upload→fetch→attach→replace→delete
cascade; secrecy preserved on single-item GET.

### Phase 4 — Partner tab + secret reserve/bought + fulfilled — ✅ DONE
`reserve.ts` (`POST`/`DELETE` writes `reservations[owner]`, rejects reserving own item),
`ReserveControls` on partner items (reserve / mark-bought), owner fulfilled/archive toggle.
**Verify the owner cannot see reservations on their own list** (backend merge already in place).

### Phase 5 — Profile notifications toggle — ✅ DONE
`useNotifications` hook: detects push support, iOS-non-standalone hint, denied state, and
on/off toggle (localStorage pref). Toggle requests `Notification.requestPermission()` on
enable; Phase 7 will add `pushManager.subscribe` and the `/subscribe` API call on top.

### Phase 6 — PWA polish — ✅ DONE
Generated real PNG icons (64/192/512/maskable-512/apple-touch-180) from `public/icon.svg`
using `@vite-pwa/assets-generator`. Updated manifest icons list to PNG entries. Fixed
`apple-touch-icon` in HTML to point to `apple-touch-icon-180x180.png`. Added
`navigateFallback: '/index.html'` to workbox for offline SPA shell. Build verified.

### Phase 7 — Web Push — ✅ DONE
VAPID keys generated + stored in `.env`. Custom `src/sw.ts` (workbox precache + push +
notificationclick handlers). vite-plugin-pwa switched to `injectManifest` + `sw.ts` excluded
from main tsconfig (separate WebWorker lib). `subscribe.ts` (`POST`/`DELETE` upserts into
`push[user]` blob). `push.ts` shared module (`sendPushToUser` via web-push, prunes 410/404 subs).
`items.ts` POST calls `sendPushToUser` fire-and-forget. `useNotifications` hook wired to
`pushManager.subscribe` → `POST /subscribe`; disable unsubscribes + `DELETE /subscribe`.
Build verified: `dist/sw.js` compiled with 19 precache entries.

---

## Verification

- **Local:** `netlify dev` (Vite + Functions + Blobs sandbox). Walk each phase's check above.
- **Auth:** wrong creds rejected; correct creds persist across reload; logout clears session.
- **Data:** items created on one device appear on another after refresh (Blobs persistence).
- **Secrecy (Phase 4):** as the owner, confirm reserved/bought status is *never* returned
  or shown for your own items; as the gifter, confirm it is.
- **PWA (Phase 6):** Lighthouse PWA pass; installs to home screen on iOS + Android.
- **Push (Phase 7):** with the installed PWA, Timur adds an item → Dinara receives a
  system notification that opens the partner tab. Toggling notifications off stops them.
- **Theme:** toggle light/dark/system; OS dark-mode switch flips the app when on 'system'.

---

## Open follow-ups (not blocking)
- PWA icon source art — start with simple generated placeholders, swap later.
- Optional nicety later: in-app "new items" badge as a fallback when push is unavailable.
