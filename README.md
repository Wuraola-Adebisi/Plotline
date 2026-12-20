# Plotline

Live: https://www.tryplotlinestudio.com

Plotline turns a major goal or life change into a visual path of meaningful milestones. Create a path by hand or use the built-in planning assistant to generate an editable starting point. Each milestone can be upcoming, current or complete, and the path can be reordered as circumstances change.

## Current product behaviour

- Plots are stored in the current browser using `localStorage`. There is no account, cloud sync or backend, so plots do not automatically move between browsers or devices.
- The planning assistant uses built-in, browser-side rules. It is not connected to a generative AI model or external API.
- Replanning preserves completed milestones. For unfinished milestones, it applies a suggested date adjustment based on the timing described by the user. Review all proposed dates before applying them.
- The plot library supports searching, favourites, archiving, filtering by active/favourite/archived status, sorting and duplication.
- Plotline keeps up to six recent browser-local recovery snapshots before changes. Restore a snapshot from the library's Recovery history; download JSON backups for durable copies outside the browser.
- Plot changes can be undone and redone (up to 40 recent changes per open session) with the toolbar or Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z. Undo history is session-only; browser-local recovery snapshots and portable JSON backups provide longer-term recovery.
- Changes are written to browser storage immediately. The app reports when a save fails, but browser storage can still be cleared or unavailable.
- Milestones can be added and edited from a plot timeline. A plot can also be exported as a readable Markdown file; the full library remains available as a versioned JSON backup.
- Browser storage can be cleared by the user or browser. Export a JSON backup from Your plots and restore it in another browser when needed. Keep backup files private and store an independent copy of information that must not be lost.

## Run locally

Use Node.js 22.12 or newer.

Copy `.env.example` to `.env` and set `VITE_SITE_URL` to the canonical public origin before building for a different domain.

```bash
npm install
npm run dev
```

- `npm run build` type-checks the project and writes a production build to `dist`.
- `npm run lint` runs ESLint.

## Routes

| Path | Page |
| --- | --- |
| `/` | Public product homepage |
| `/create` | Create a plot |
| `/plots` | Browser-local plot library with search, filters, favourites, archive, recovery history and backup/restore |
| `/plot/:id` | A plot timeline with milestone editing, reordering and Markdown export |
| `/privacy`, `/terms` | Legal pages |
| `/contact/` | Public contact page |

## Stack

React 19, TypeScript, Vite, React Router, Tailwind CSS v4 and lucide-react. Design tokens and the font stack are in `src/index.css`.

## Maintenance

GitHub Actions runs lint, a production build and an npm vulnerability report on pull requests. Dependabot checks npm packages and GitHub Actions weekly. Compatible dependency security fixes are kept in the lockfile.

## Deployment and SEO

Deployed on Vercel. `vercel.json` rewrites client-side routes to `index.html`, allowing direct visits and refreshes on application routes.

The homepage has static title, description, canonical, Open Graph and Twitter metadata in `index.html`. The React app updates route metadata after navigation. Set `VITE_SITE_URL` at build time if deploying to a different canonical domain. The sitemap lists public pages only. Personal plot routes, create/library screens and legal routes are marked noindex.

Note: this is a client-rendered Vite application. Search and social crawlers that do not execute JavaScript will only see the static homepage metadata on client-side routes. Full per-route crawler-visible metadata requires prerendering or server-side rendering.

## Public contact page

The public contact page is available at `https://www.tryplotlinestudio.com/contact/`. It uses `scripts/prerender-contact.mjs` after the Vite build to emit crawler-readable HTML, page-specific metadata, canonical and Open Graph URLs, Twitter metadata, and ContactPage structured data. The page is included in `public/sitemap.xml`. Contact email: `contact@tryplotlinestudio.com`.
