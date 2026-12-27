<div align="center">
  <img src="apps/web/public/nexus-icon.svg" alt="NEXUS Logo" width="64" height="64" />
  <h1>NEXUS</h1>
  <p><strong>A calm, zero-cost, offline-first personal knowledge management workspace on Cloudflare Workers &amp; D1.</strong></p>

  <p>
    <a href="https://nexus-app.sushmitac2011.workers.dev"><img src="https://img.shields.io/badge/Live_Demo-nexus--app.sushmitac2011.workers.dev-2563EB?style=flat-square" alt="Live Demo" /></a>
    <a href="https://github.com/HirthikBalaji/NEXUS/actions/workflows/ci.yml"><img src="https://github.com/HirthikBalaji/NEXUS/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-15803D?style=flat-square" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Runtime-Cloudflare_Workers_+_D1-F38020?style=flat-square" alt="Cloudflare Workers + D1" />
    <img src="https://img.shields.io/badge/Cost-%E2%82%B90_%2F_%240_Free_Tier-4B5563?style=flat-square" alt="Zero Cost" />
  </p>
</div>

---

**NEXUS** is designed to feel like a peaceful macOS productivity app for long-form writing, structured organization, connected thinking, and private ownership—running completely within **Cloudflare Free Tier** limits without external paid databases, email providers, or storage subscriptions.

**Live Application:** [https://nexus-app.sushmitac2011.workers.dev](https://nexus-app.sushmitac2011.workers.dev)

---

## Visual Tour

<table>
  <tr>
    <td width="50%">
      <strong>Calm Light Mode</strong><br />
      <img src="docs/screenshots/11-light-theme.png" alt="NEXUS Light Theme" />
    </td>
    <td width="50%">
      <strong>Refined Dark Mode</strong><br />
      <img src="docs/screenshots/10-dark-theme.png" alt="NEXUS Dark Theme" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Spotlight Command Palette (<code>⌘K</code> / <code>Ctrl+K</code>)</strong><br />
      <img src="docs/screenshots/06-command-palette.png" alt="NEXUS Command Palette" />
    </td>
    <td width="50%">
      <strong>Split Preview &amp; Inspector</strong><br />
      <img src="docs/screenshots/08-note-inspector.png" alt="NEXUS Inspector" />
    </td>
  </tr>
</table>

---

## Core Capabilities

- **macOS-Inspired Three-Region Workspace**: Collapsible, resizable left sidebar, middle note list with context menus, wide distraction-free editor canvas, and an optional collapsible inspector (`Info`, `Links`, `History`).
- **Hybrid CodeMirror 6 Markdown Editor**: Supports Markdown source, split live preview, full preview, focus writing mode, and reading mode—plus `[[Wiki-Link]]` autocomplete and sanitized `react-markdown` + `remark-gfm` + `rehype-sanitize` rendering.
- **Knowledge Graph & Backlinks**: Automatic extraction and resolution of `[[Wiki-Links]]`, live backlink discovery, and an interactive SVG knowledge graph.
- **Organization & SQLite FTS5 Search**: Nested folders (with server-side cycle and workspace isolation checks), color-coded tags, favorites, quick notes, pin, archive, trash/restore, and ranked full-text search across titles, bodies, and tags.
- **Selective Token-Hashed Sharing**: Generate unguessable read-only or editable share links (`/share/:token`) with optional expiry and instant revocation. Tokens are stored strictly as SHA-256 hashes and never leak sibling workspace notes.
- **Offline-First Persistence & Conflict Resolution**: Local Dexie.js IndexedDB caching, immediate draft persistence, coalesced offline `sync_operation` queue with idempotency keys (`clientOpId`), automatic sync on reconnection, and revision-based conflict resolution UI.
- **Full Data Portability**: Export individual notes as Markdown (`.md`) with YAML frontmatter or export an entire workspace as portable JSON.
- **Zero-Cost Authentication**: Self-hosted Better Auth with Drizzle D1 adapter and native Web Crypto `PBKDF2-SHA256` password hashing (stays comfortably under Cloudflare Workers Free CPU limits).

---

## Architecture

```mermaid
flowchart LR
    Browser["React 19 PWA + CodeMirror 6 + Dexie IndexedDB"] -->|"/api/* (Same-Origin)"| Worker["Cloudflare Worker (Hono + Better Auth)"]
    Browser -->|"Static Assets & Service Worker"| Assets["Workers Static Assets (apps/web/dist)"]
    Worker -->|"Drizzle ORM + FTS5"| D1["Cloudflare D1 (SQLite)"]
```

### Repository Structure

```text
NEXUS/
├── apps/
│   ├── web/              # React 19, Vite 8, Tailwind v4, Radix UI, CodeMirror 6, Dexie PWA
│   └── api/              # Cloudflare Worker, Hono 5, Better Auth, Drizzle ORM, D1
├── packages/
│   └── shared/           # Shared Zod schemas, TypeScript DTOs, Markdown & wiki-link parsers
├── migrations/           # D1 SQL migrations (Better Auth + 12 app tables + FTS5)
├── docs/                 # Architecture, ER diagram, API contract, checklists, screenshots
├── scripts/              # Deployment helper scripts
└── tests/                # Unit, API integration, and Playwright E2E test suites
```

Further documentation:
- [Architecture & Database ER Diagram](docs/ARCHITECTURE.md)
- [REST API Contract](docs/API_CONTRACT.md)
- [Feature Completion Checklist](docs/FEATURE_CHECKLIST.md)
- [Security Audit Checklist](docs/SECURITY_CHECKLIST.md)

---

## Local Development

### Prerequisites
- **Node.js** `>= 22.19.0` (tested on `v24.24.0`)
- **pnpm** `12+` (`corepack enable`)

### Quick Start

```bash
# 1. Install dependencies
pnpm install

# 2. Configure local environment variables
cp .dev.vars.example .dev.vars

# 3. Apply local Cloudflare D1 migrations (includes FTS5)
npx wrangler d1 migrations apply nexus-db --local

# 4. Run full-stack development (Vite + Wrangler Worker)
pnpm dev
```

Or serve the production-built SPA directly from Wrangler (single-origin at `http://localhost:8787`):

```bash
pnpm --filter @nexus/web build
pnpm dev:api
```

---

## Environment Variables

| Variable | Where Set | Purpose |
|---|---|---|
| `BETTER_AUTH_SECRET` | `.dev.vars` / `wrangler secret` | 32+ character secret key for Better Auth session signing |
| `BETTER_AUTH_URL` | `.dev.vars` (optional) | Override base origin when behind custom proxies |
| `APP_ORIGIN` | `.dev.vars` (optional) | Frontend dev origin allowed by CORS (`http://localhost:5173`) |
| `ENVIRONMENT` | `wrangler.jsonc` | `development` or `production` |

---

## Testing & Verification

```bash
# Typecheck all workspace packages
pnpm typecheck

# Production build
pnpm build

# Unit & Markdown XSS sanitization tests
pnpm test

# Full API integration suite (against running Worker at :8787 or NEXUS_API_URL)
pnpm test:integration

# Full Playwright end-to-end suite (against running Worker or NEXUS_E2E_URL)
pnpm test:e2e
```

---

## Zero-Cost Cloudflare Deployment

1. Authenticate Wrangler:
   ```bash
   npx wrangler login
   ```
2. Provision a free D1 database and update `database_id` in [wrangler.jsonc](wrangler.jsonc):
   ```bash
   npx wrangler d1 create nexus-db
   ```
3. Set your production auth secret:
   ```bash
   openssl rand -hex 32 | npx wrangler secret put BETTER_AUTH_SECRET
   ```
4. Build, migrate remote D1, and deploy:
   ```bash
   ./scripts/deploy.sh
   ```

### Free-Tier Limits & Graceful Degradation
- **Cloudflare Workers Free**: 100,000 Worker requests/day (static SPA assets served via Workers Assets).
- **Cloudflare D1 Free**: 5 GB storage, 5M row reads/day, 100k row writes/day.
- If D1 limits or network outages occur (`503 QUOTA_EXCEEDED` or offline), NEXUS preserves all unsynchronized edits safely in browser IndexedDB (`Dexie`) and queues sync operations for automatic retry.

---

## Known Limitations & Roadmap

- **Attachments**: Uses browser-local IndexedDB storage by default so zero R2 billing details are needed; `attachment.storage_provider` is designed for optional R2 support later.
- **Email Recovery**: Email verification and password-reset emails are omitted in the zero-cost MVP since no paid email sender is configured.
- **Collaboration**: Uses revision-based optimistic concurrency and selective share links; real-time multi-cursor CRDT sync is planned for future releases alongside daily notes, templates, and Markdown ZIP export.

## License

MIT — see [LICENSE](LICENSE).
