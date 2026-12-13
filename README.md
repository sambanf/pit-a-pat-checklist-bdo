<div align="center">
  <img src="./static/logo.jpg" alt="Pit-A-Pat Checklist BDO Logo" width="120" />
  <h1>Pit-A-Pat Checklist BDO</h1>
  <p>Universal Black Desert Online crafting checklist for every <strong>bdolytics.com</strong> recipe.</p>
</div>

---

## Features

- **All ~990 BDO Recipes**: Search by item name, filter by lifeskill (`Alchemy`, `Cooking`, `Processing`), or paste any `bdolytics.com/en/crafting/...` URL (e.g., `[Party] Harmony Draught - Edania`).
- **3 Synchronized Checklist Views**:
  - **Raw Materials**: Aggregated shopping/gathering checklist with Done / Not Done toggles, search filter, Hide Done toggle, and All Done / Clear actions.
  - **Bottom-Up Steps**: Grouped by crafting tier (`Tier 1` base crafts → `Final Product`), merging duplicate sub-crafts and showing direct ingredients per step.
  - **Full Recipe Tree**: Interactive expandable tree with optional parent→child cascade checking, material group selectors (e.g., Green vs. Blue elixirs), and **Buy / Craft** overrides that dynamically recalculate raw materials and steps.
- **Multi-Recipe Persistence**: Tracks progress across multiple crafting projects simultaneously in browser `localStorage`, plus **Export / Import JSON** backup support.
- **Built-in API Proxy & Cache**: SvelteKit server route (`/api/bdolytics`) fetches and caches bdolytics' public tRPC dataset for 30 minutes with zero browser CORS issues.

---

## Tech Stack

- **Framework:** SvelteKit 2 + Svelte 5 (TypeScript)
- **Adapter:** `@sveltejs/adapter-node` (Docker & Node.js production server)
- **Styling & Icons:** Tailwind CSS v4 + `lucide-svelte`
- **Data Source:** `bdolytics.com` public tRPC API (`getCraftingRecipes`, `getMaterialGroups`, `getCraftingItemMetadata`) + `cdn.questlog.gg/black-desert` item icons

---

## Project Structure

```text
Pit-A-Pat Checklist BDO/
├── .woodpecker.yml              # Woodpecker CI pipeline (check + Docker deploy)
├── Dockerfile                   # 2-stage node:24-alpine production image (port 3010)
├── docker-compose.yml           # CasaOS / manual Docker Compose (port 3010)
├── docker-compose.prod.yml      # Woodpecker CI production Compose (port 3010)
├── static/
│   └── logo.jpg                 # Pit-A-Pat mascot logo & favicon
└── src/
    ├── app.html                 # HTML shell + dark color-scheme + favicon
    ├── app.css                  # Tailwind v4 + accessible checkbox/scrollbar styles
    ├── lib/
    │   ├── types.ts             # Recipe, tree node, and checklist TypeScript types
    │   ├── bdo-helpers.ts       # Grade colors, method badges, URL parser, icon URLs
    │   ├── recipe-engine.ts     # Recursive tree builder, raw material & tier aggregator
    │   ├── checklist-store.svelte.ts  # Svelte 5 runes store with localStorage persistence
    │   └── components/
    │       ├── RecipePicker.svelte
    │       ├── RawMaterialsView.svelte
    │       ├── CraftingStepsView.svelte
    │       └── TreeNodeRow.svelte
    └── routes/
        ├── +layout.svelte
        ├── +page.svelte         # Main Pit-A-Pat Checklist workspace
        └── api/
            ├── bdolytics/+server.ts   # Cached proxy for bdolytics tRPC endpoints
            ├── icon/+server.ts        # Optional icon proxy
            └── health/+server.ts      # Docker / Woodpecker healthcheck endpoint
```

---

## Local Development

**Requirements:** Node.js 20+ (tested on Node 24 / 26)

```bash
npm install
npm run dev
```

Open `http://localhost:5173/`.

### Useful Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server (default port `5173`) |
| `npm run check` | Run `svelte-kit sync` and `svelte-check` TypeScript verification |
| `npm run build` | Build production Node.js bundle into `build/` |
| `npm run preview` | Preview the production build locally |

---

## Server Deployment (Docker & Woodpecker CI)

> **Port Assignment:** Runs on port **`3010`** (separate from WarungPrana on port `3000`).

### Option A: Automatic Deploy with Woodpecker CI

`.woodpecker.yml` runs two stages:
1. **`check`** *(all pushes & pull requests)*: runs `npm ci`, `npm run check`, and `npm run build` on `node:24-alpine`.
2. **`deploy`** *(push to `main` or manual trigger)*: builds and restarts the container via `docker-compose.prod.yml` on port **`3010`**, waits for `/api/health` to report `healthy`, and prunes old images.

**Woodpecker Setup Checklist:**
1. Enable the repository in Woodpecker CI.
2. Mark the repository as **Trusted** in Woodpecker (`Settings → Project → Trusted`) so the `deploy` step can mount `/var/run/docker.sock`.
3. Push to `main` (no secrets required — no database credentials needed).

### Option B: Manual Docker / CasaOS Deploy

```bash
docker compose up -d --build
```

The app will be available at `http://<server-ip>:3010`, and health status can be checked at `http://<server-ip>:3010/api/health`.
