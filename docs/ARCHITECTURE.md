# NEXUS — Architecture & Implementation Plan (Milestone 0)

## 1. Zero-Cost Architecture Confirmation

All selected services and libraries run strictly within free-tier or zero-cost local/open-source boundaries with **no payment details or paid subscriptions**:

| Layer | Technology | Cost / Free Tier Scope |
|---|---|---|
| Compute & Static Hosting | Cloudflare Workers Free (`workers.dev`) | Single Worker serving `/api/*` + Vite SPA static assets (`[assets]` binding); 100k Worker req/day |
| Primary Database | Cloudflare D1 Free (SQLite + FTS5) | 5 GB storage, 5M rows read/day, 100k rows written/day |
| Authentication | Better Auth + Drizzle SQLite adapter | Self-hosted in Worker; email/password via Web Crypto PBKDF2 (fits <10ms Worker CPU budget); no paid email provider |
| Client Persistence | Dexie.js (IndexedDB) + Service Worker | Local offline cache, draft safety, offline edit queue, and local attachment blob storage |
| Frontend Stack | React 19, Vite, TypeScript, Tailwind CSS v4, Radix UI, Lucide, Zustand, CodeMirror 6, react-markdown + remark-gfm + rehype-sanitize | 100% open-source, system fonts (`-apple-system`), zero external font/CDN runtime dependencies |
| Attachments | Local IndexedDB blobs (default) with optional R2 hook | Functional without Cloudflare R2 payment setup; extensible if R2 is enabled later |

## 2. Repository Structure

```text
NEXUS/
├── apps/
│   ├── web/                   # React 19 + Vite + Tailwind + CodeMirror 6 + Dexie PWA
│   └── api/                   # Cloudflare Worker + Hono + Better Auth + Drizzle D1
├── packages/
│   └── shared/                # Shared Zod schemas, TypeScript DTOs, constants, Markdown link parser
├── migrations/                # SQL migrations for Cloudflare D1 (Better Auth + app + FTS5)
├── docs/                      # Architecture, ER diagram, API contract, visual/security checklists
├── tests/                     # Unit, API integration, security/XSS, and Playwright E2E tests
├── scripts/                   # Local D1 migration/seed/audit helper scripts
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
├── wrangler.jsonc
└── README.md
```

## 3. Database Entity Relationship Diagram

```mermaid
erDiagram
    user ||--o{ session : has
    user ||--o{ account : has
    user ||--o{ workspace : owns
    user ||--o{ workspace_member : joins
    user ||--o{ device : registers

    workspace ||--o{ workspace_member : has
    workspace ||--o{ folder : contains
    workspace ||--o{ note : contains
    workspace ||--o{ tag : defines
    workspace ||--o{ note_share : scopes

    folder ||--o{ folder : nests
    folder ||--o{ note : groups

    note ||--o{ note_tag : tagged_with
    tag ||--o{ note_tag : applied_to
    note ||--o{ note_link : links_from
    note ||--o{ note_link : links_to
    note ||--o{ note_version : snapshots
    note ||--o{ note_share : shared_via
    note ||--o{ attachment : embeds

    user ||--o{ sync_operation : submits
    device ||--o{ sync_operation : originates
```

### Schema Tables
- **Auth (Better Auth generated)**: `user`, `session`, `account`, `verification`
- **Workspaces**: `workspace`, `workspace_member`
- **Knowledge Graph & Notes**: `folder`, `note`, `tag`, `note_tag`, `note_link`, `note_version`, `note_fts` (SQLite FTS5)
- **Sharing & Attachments**: `note_share` (stores SHA-256 `token_hash` only), `attachment`
- **Offline Sync**: `device`, `sync_operation`

## 4. UI Component Inventory

- **Shell & Layout**: `AppShell`, `AppSidebar`, `TopToolbar`, `InspectorPanel`, `EmptyState`, `ErrorState`, `Skeleton`, `ConfirmationDialog`, `ToastRegion`
- **Navigation & Organization**: `WorkspaceSwitcher`, `SidebarSection`, `FolderTree`, `FolderTreeItem`, `TagList`, `Breadcrumbs`, `UserMenu`
- **Notes & Editor**: `NoteList`, `NoteListItem`, `NoteContextMenu`, `NoteTitleInput`, `MarkdownEditor` (CodeMirror 6), `EditorToolbar`, `EditorModeSwitcher`, `EditorStatus`, `MarkdownPreview` (sanitized), `CodeBlock`, `TableRenderer`, `WikiLinkAutocomplete`
- **Inspector & History**: `NoteMetadata`, `NoteProperties`, `BacklinksPanel`, `OutgoingLinksPanel`, `NoteHistoryDrawer`
- **Discovery & Commands**: `CommandPalette` (Cmd/Ctrl+K), `GlobalSearch`, `SearchResults`, `SearchFilters`, `SearchHighlight`, `KnowledgeGraphView`
- **Sharing & Offline**: `ShareDialog`, `ShareLinkList`, `PermissionSelector`, `SyncStatusIndicator`, `ConflictResolutionDialog`, `ExportDialog`, `SettingsModal`

## 5. Design Tokens (macOS-Inspired Calm Light & Dark Themes)

- **Typography**: `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` (UI & reading) and `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` (code).
- **Scale**: App title 15px semibold; Page title 28px semibold; Note title 32px semibold; Body 15.5px / 1.68 line-height; Secondary 13px; Metadata 11.5px.
- **Semantic Tokens**: `--background`, `--foreground`, `--surface`, `--surface-secondary`, `--sidebar`, `--border`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`, `--destructive`, `--success`, `--warning`, `--focus-ring`, `--popover`.
- **Light Theme**: Warm paper off-white `#FAF9F7`, pure white editor `#FFFFFF`, tinted sidebar `#F3F2EF`, soft neutral separators `#E6E4DF`, restrained cobalt accent `#2563EB`.
- **Dark Theme**: Deep charcoal `#161719` (never pure `#000000`), elevated editor `#1C1D21`, sidebar `#131416`, soft off-white `#ECEEF2`, muted `#9298A5`, hairline separator `#282A30`, calm blue accent `#5B9BFF`.

## 6. Dependency Plan

- **Shared (`@nexus/shared`)**: `zod`
- **Frontend (`@nexus/web`)**: `react`, `react-dom`, `react-router-dom`, `zustand`, `dexie`, `lucide-react`, `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-context-menu`, `@radix-ui/react-popover`, `@radix-ui/react-tooltip`, `@radix-ui/react-tabs`, `@radix-ui/react-toast`, `@codemirror/state`, `@codemirror/view`, `@codemirror/commands`, `@codemirror/search`, `@codemirror/autocomplete`, `@codemirror/lang-markdown`, `@codemirror/language-data`, `@codemirror/language`, `@lezer/highlight`, `react-markdown`, `remark-gfm`, `rehype-sanitize`, `tailwindcss`, `@tailwindcss/vite`, `vite`, `@vitejs/plugin-react`
- **Backend (`@nexus/api`)**: `hono`, `better-auth`, `drizzle-orm`, `drizzle-kit`, `@cloudflare/workers-types`, `zod`
- **Root / QA**: `typescript`, `vitest`, `wrangler`, `@playwright/test`

## 7. Implementation Sequence

1. **M0**: Architecture, ER diagram, API contract, dependency plan, monorepo scaffolding.
2. **M1**: Visual design system, light/dark/system themes, macOS-inspired 3-pane shell, Cmd+K command palette, interactive frontend shell verified visually.
3. **M2**: Hono Cloudflare Worker, Wrangler static assets + D1 binding, Drizzle ORM, initial migrations, `/api/health`.
4. **M3**: Better Auth D1 integration (Web Crypto PBKDF2), registration/login/logout, session guards, personal workspace auto-provisioning & isolation.
5. **M4**: Notes CRUD API, CodeMirror 6 hybrid Markdown editor (source/live split/reading/writing modes), debounced local+remote autosave.
6. **M5**: Nested folders (workspace-validated), tags, favorites, archive, trash/restore, `[[wiki-links]]` + backlinks, FTS5 full-text search.
7. **M6**: Token-hashed read-only / editable note shares, expiry & revocation, server-side permission checks.
8. **M7**: Dexie.js IndexedDB cache, offline editing, queued sync operations with idempotency keys, revision conflict detection & diff merge UI.
9. **M8**: Revision snapshots & restore, keyboard navigation, context menus, responsive mobile drawer, PWA manifest & offline service worker.
10. **M9**: Unit, integration, authorization/IDOR, XSS sanitization, and Playwright E2E tests, visual screenshot audit, security review, deployment & documentation.
