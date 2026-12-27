# NEXUS API Contract

All API routes are served under `/api` on the Cloudflare Worker with JSON payloads (`application/json`) and uniform error envelopes:

```json
{
  "error": {
    "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | QUOTA_EXCEEDED | INTERNAL_ERROR",
    "message": "Human-readable description",
    "details": {}
  }
}
```

## Authentication (`/api/auth/*`)
Handled by Better Auth (`/api/auth/sign-up/email`, `/api/auth/sign-in/email`, `/api/auth/sign-out`, `/api/auth/get-session`).
- Session cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in HTTPS environments.
- On user creation (or first authenticated `/api/workspaces` bootstrap), a default Personal Workspace is provisioned automatically in a transaction/batch.

## Health (`/api/health`)
- `GET /api/health` — Returns `{ ok: true, database: "ok" | "degraded", timestamp }`.

## Workspaces (`/api/workspaces`)
- `GET /api/workspaces` — List workspaces where current user is a member.
- `POST /api/workspaces` — Create workspace `{ name }`.
- `GET /api/workspaces/:id` — Get workspace details + current user's role.
- `PATCH /api/workspaces/:id` — Rename workspace `{ name }` (owner/editor).
- `DELETE /api/workspaces/:id` — Delete non-personal workspace (owner only).
- `GET /api/workspaces/:id/export` — Export all non-deleted notes, folders, and tags as portable JSON/Markdown bundle.

## Folders (`/api/folders`)
- `GET /api/folders?workspaceId=...` — List workspace folders.
- `POST /api/folders` — Create `{ workspaceId, name, parentId? }`. Validates `parentId` belongs to same `workspaceId`.
- `PATCH /api/folders/:id` — Update `{ name?, parentId?, sortOrder? }`. Rejects cycles and cross-workspace parents.
- `DELETE /api/folders/:id` — Delete folder (moves child notes to parent/root and cascades or reparents safely).

## Notes (`/api/notes`)
- `GET /api/notes?workspaceId=...&view=all|quick|favorites|recent|archived|trash&folderId=...&tagId=...&sort=updated|created|title`
- `POST /api/notes` — Create `{ id?, workspaceId, folderId?, title, content?, isQuickNote?, isPinned?, isFavorite? }`. Parses `[[wiki-links]]` and updates `note_link` + `note_fts`.
- `GET /api/notes/:id` — Get note + tags + outgoing links + backlinks.
- `PATCH /api/notes/:id` — Update `{ title?, content?, folderId?, isPinned?, isFavorite?, isArchived?, isQuickNote?, tagIds?, expectedRevision? }`. Returns `409 CONFLICT` with server note if `expectedRevision` mismatches.
- `DELETE /api/notes/:id?permanent=true|false` — Soft-delete (`deletedAt = now`) by default; permanent delete only when already trashed or `?permanent=true`.
- `POST /api/notes/:id/restore` — Restore note from trash.
- `POST /api/notes/:id/duplicate` — Duplicate note within same workspace.

## Tags (`/api/tags`)
- `GET /api/tags?workspaceId=...` — List workspace tags with note counts.
- `POST /api/tags` — Create `{ workspaceId, name, color }`.
- `PATCH /api/tags/:id` — Rename / recolor `{ name?, color? }`.
- `DELETE /api/tags/:id` — Remove tag and `note_tag` associations.

## Search (`/api/search`)
- `GET /api/search?workspaceId=...&q=...&tagId=...&folderId=...&includeArchived=false` — FTS5 ranked search across titles, content, and tag names with safe snippet highlighting (`<mark>` escaped cleanly on client/server).

## History (`/api/notes/:id/versions`, `/api/notes/:id/restore-version`)
- `GET /api/notes/:id/versions` — List saved revisions ordered newest first.
- `POST /api/notes/:id/restore-version` — Restore `{ versionId }` into a new revision (preserving full history).

## Sharing (`/api/notes/:id/share`, `/api/shares/:token`, `/api/shares/:id`)
- `GET /api/notes/:id/shares` — List active/revoked share records (metadata only, never plaintext token).
- `POST /api/notes/:id/share` — Create `{ permission: "read" | "edit", expiresInHours? }`. Returns plaintext token **once**; stores only SHA-256 `token_hash`.
- `DELETE /api/shares/:id` — Revoke share (verifies workspace access).
- `GET /api/shares/:token` — Public access by token: returns `{ note, permission, expiresAt }` if valid, unrevoked, and unexpired. Never leaks workspace data or sibling notes.
- `PATCH /api/shares/:token` — Public edit by token: strictly requires `permission === "edit"` (returns `403` for `read`), updates `title`/`content` with `expectedRevision` check and creates a revision snapshot.

## Sync (`/api/sync`, `/api/sync/status`)
- `POST /api/sync` — Batch sync `{ deviceId, workspaceId, operations: [...] }`. Idempotent on `(userId, clientOpId)`, enforces optimistic concurrency on `baseRevision`, returns applied changes + conflicts + server delta since `lastSyncAt`.
- `GET /api/sync/status?workspaceId=...` — Returns latest server timestamp and sync health.
