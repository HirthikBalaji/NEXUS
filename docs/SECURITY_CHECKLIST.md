# NEXUS Security Checklist

- [x] **Authentication & Password Hashing**: Better Auth (`emailAndPassword`) configured with native Web Crypto `PBKDF2-SHA256` (100,000 iterations, random 16-byte salt, constant-time compare) to stay safely inside Cloudflare Workers Free CPU budget.
- [x] **Session Security**: `HttpOnly`, `SameSite=Lax` cookies; `Secure` enabled automatically over HTTPS origins; origin checks enforced via `trustedOrigins`.
- [x] **Server-Side Authorization & IDOR Prevention**: Every workspace, folder, note, tag, search, version, and sync route verifies `requireAuth` and `assertWorkspaceAccess` against `workspace_member` in D1. Client-supplied `workspaceId`, `folderId`, and `tagIds` are validated against workspace ownership.
- [x] **Cross-Workspace Integrity**: Folders validate `parentId` belongs to the exact same `workspaceId` and reject cyclic hierarchies; notes validate `folderId` and `tagIds` belong to the note's `workspaceId`.
- [x] **Share Link Hardening**:
  - 256-bit random base64url tokens (`crypto.getRandomValues`).
  - Only SHA-256 `token_hash` is persisted in `note_share`; plaintext token is returned once at creation.
  - `read` shares reject `PATCH /api/shares/:token` with `403 FORBIDDEN`.
  - Revoked, expired, and soft-deleted notes return `404` and never leak `workspaceId` or sibling notes.
- [x] **XSS Prevention**: Markdown renders via `react-markdown` (without `rehype-raw`) + `rehype-sanitize` + strict protocol allowlist (`https:`, `http:`, `mailto:`, `#nexus-wiki:`), verified by unit tests and Playwright E2E checks. Search snippets use non-HTML highlight markers rendered as React elements (never `dangerouslySetInnerHTML`).
- [x] **Security Headers**: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin` applied on `/api/*`.
- [x] **Secrets Hygiene**: `.dev.vars` and `.wrangler/` are gitignored; zero server secrets exist in `apps/web`.
