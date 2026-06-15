# Family Wishlist PWA

A tiny shared wishlist for two people (Timur & Dinara). Mobile-first PWA, hosted on
Netlify with Netlify Blobs for storage and Netlify Functions for the API.

See the full implementation plan and phase progress in [`docs/PLAN.md`](docs/PLAN.md).

## Stack

- **React + Vite + TypeScript** frontend (`src/`)
- **Netlify Functions** API (`netlify/functions/`) mounted at `/api/*`
- **Netlify Blobs** for items, images, reservations, push subscriptions
- **vite-plugin-pwa** for the installable PWA + offline shell

## Local development

1. Install deps:
   ```bash
   npm install
   ```
2. Create your local env file and fill it in:
   ```bash
   cp .env.example .env
   ```
3. Run the app + functions + blobs sandbox together (needs the Netlify CLI):
   ```bash
   npx netlify dev
   ```
   Open the URL it prints (defaults to http://localhost:8888).

> Plain `npm run dev` only runs the frontend — the `/api/*` calls need
> `netlify dev` so the Functions and Blobs sandbox are available.

## Build

```bash
npm run build      # type-check + production build to dist/
npm run preview    # preview the built bundle
```

## Deploy (Netlify)

1. Push this repo to GitHub and "Add new site → Import an existing project" in Netlify.
2. Build settings come from `netlify.toml` (build `npm run build`, publish `dist`,
   functions `netlify/functions`). Netlify Blobs is enabled automatically.
3. Add the environment variables from `.env.example` under
   **Site settings → Environment variables**.

## Status

Implemented: auth + session, my/partner wishlists, add/edit/delete items, photo upload
(client-side compression) + cropped image cards, item detail page, theme
(light/dark/system), 4-tab navigation. **Coming next:** secret reserve/mark-bought,
fulfilled/archive, PWA icons, Web Push notifications.
