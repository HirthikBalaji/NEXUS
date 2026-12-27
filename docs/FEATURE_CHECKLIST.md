# NEXUS Feature Completion Checklist

- [x] **M0 Foundation**: Zero-cost architecture, ER diagram, API contract, pnpm monorepo (`apps/web`, `apps/api`, `packages/shared`).
- [x] **M1 Visual Shell & Design System**: macOS-inspired Light & Dark & System themes, centralized CSS design tokens, system fonts, collapsible/resizable sidebar, note list, CodeMirror 6 editor canvas, optional collapsible inspector, `Cmd/Ctrl+K` Spotlight Command Palette, responsive mobile drawers.
- [x] **M2 Cloudflare Foundation**: Hono Worker, `wrangler.jsonc` with D1 + Workers Static Assets, Drizzle ORM schema, official Better Auth schema generation + `0000_green_old_lace.sql` + `0001_fts5.sql`, `/api/health`.
- [x] **M3 Auth & Workspaces**: Email/password sign-up & sign-in, session cookies, automatic personal workspace provisioning, workspace switcher/create/rename, cross-user workspace isolation.
- [x] **M4 Notes & Hybrid Editor**: Full Notes CRUD, CodeMirror 6 Markdown source, live preview, split preview, focus writing mode, reading mode, contextual formatting bar, debounced autosave with save status.
- [x] **M5 Organization & Discovery**: Nested folders (cycle & workspace-checked), colored tags, favorites, quick notes, pin, duplicate, archive, trash/restore/permanent delete, `[[Wiki-Links]]` with autocomplete & backlinks + auto-resolution, SQLite FTS5 ranked search, SVG Knowledge Graph.
- [x] **M6 Sharing & Permissions**: Read-only & editable share links, optional expiry, revocation, `/share/:token` standalone view/editor without workspace exposure.
- [x] **M7 Offline-First & Sync**: Dexie IndexedDB cache, offline note/folder/tag mutations, idempotent `sync_operation` queue (`clientOpId`), automatic reconnect sync, revision-based optimistic concurrency conflict detection & resolution dialog.
- [x] **M8 History & Polish**: Note version snapshots & restore with preview, Markdown `.md` and portable workspace `.json` export, keyboard shortcuts, context menus, loading/empty/error states, PWA manifest + service worker.
- [x] **M9 Security, QA & Docs**: Unit tests, XSS sanitization tests, API integration tests, Playwright E2E + 12 visual audit screenshots, `wrangler deploy --dry-run` verification, README & checklists.
