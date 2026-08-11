# Money tracker

Everything — frontend and backend — deployed as a single Vercel project.

- **Frontend**: Vite + React, served as static files from Vercel's CDN.
- **Backend**: Vercel Serverless Functions, one file per route, under `/api`.
- **Database**: Postgres, hosted by Neon, connected through the Vercel Marketplace.
  Neon is used instead of SQLite because serverless functions don't have a
  persistent local disk — see the note at the bottom for why.

## Project layout

```
money-tracker/
  api/
    health.js
    categories/
      index.js       GET  /api/categories   POST /api/categories
      [id].js         PATCH /api/categories/:id   DELETE /api/categories/:id
    transactions/
      index.js       GET  /api/transactions  POST /api/transactions
      [id].js         DELETE /api/transactions/:id
  lib/
    db.js             Neon connection helper, shared by all functions
  src/
    App.jsx           The whole UI
    main.jsx
  schema.sql           Run this once to create your tables
  index.html
  package.json
```

## Deploy

1. **Push this folder's contents to your GitHub repo**, replacing whatever
   was there before (the old `frontend/` and `backend/` folders aren't
   needed anymore — this replaces both).

2. **Import the repo into Vercel.** vercel.com → New Project → import your
   repo. Vercel auto-detects Vite, so the default build settings are
   correct — no root directory override needed this time, since everything
   lives at the repo root.

3. **Add a database.** In your new Vercel project, go to the **Storage**
   tab → **Connect Database** → choose **Neon** (Postgres) → follow the
   prompts to create a free Neon project. This automatically sets a
   `DATABASE_URL` environment variable on your Vercel project — you don't
   type it in yourself.

4. **Create the tables.** From the Storage tab, click **Open in Neon** to
   get to the Neon console, open the **SQL Editor**, paste in the contents
   of `schema.sql`, and run it. This creates the `categories` and
   `transactions` tables and seeds Food/Friends/Outings.

5. **Redeploy.** Go to your project's Deployments tab and redeploy the
   latest one (adding the database only takes effect on a deployment made
   after it's connected). After that, your Vercel URL serves the whole
   app — UI and API on the same domain.

## Local development

```bash
npm install -g vercel   # one time
vercel link              # connect this folder to your Vercel project
vercel env pull .env.local   # fetches DATABASE_URL into .env.local
npm install
npm run dev               # runs `vercel dev` — serves frontend + /api together
```

`vercel dev` emulates the real deployment locally on one port (usually
`http://localhost:3000`), so `/api/categories` etc. work exactly like they
will in production.

## Why not just keep using SQLite?

Vercel's serverless functions don't have a persistent, writable disk — each
invocation can run in a fresh, isolated environment, and any file written
locally disappears afterward (or is invisible to the *next* invocation,
which might be a completely different instance). SQLite depends on a single
stable file on disk to work correctly, which is exactly what serverless
functions don't provide. Postgres (via Neon) instead lives as its own
persistent service that every function invocation connects to over the
network, which is the standard pattern for databases on serverless
platforms.
