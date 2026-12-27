# Security Policy

## Supported Versions

Security updates are applied to the `main` branch and deployed directly to Cloudflare Workers.

## Reporting a Vulnerability

If you discover a security vulnerability (authentication, authorization/IDOR, XSS in Markdown rendering, share-token leakage, or sync injection), please **do not** open a public GitHub issue with exploit details.

Instead, please report it privately via GitHub Security Advisories (`Security` -> `Report a vulnerability`) or contact the maintainer directly. Include:

- Affected endpoint or component
- Reproduction steps or minimal proof of concept
- Potential impact

## Security Architecture Highlights

- **Authentication & Password Hashing**: Better Auth with native Web Crypto `PBKDF2-SHA256` (100,000 iterations, random 16-byte salt, constant-time verification).
- **Authorization**: Every workspace, folder, note, tag, search, version, and sync route validates session ownership against `workspace_member` in D1.
- **Share Links**: 256-bit cryptographically random tokens (`crypto.getRandomValues`), stored exclusively as SHA-256 hashes in `note_share`, with strict server-side `read` vs `edit` enforcement, expiration, and revocation.
- **Markdown XSS Protection**: Rendered using `react-markdown` without `rehype-raw`, filtered with `rehype-sanitize`, and enforced by an explicit URL protocol allowlist (`https:`, `http:`, `mailto:`, `#nexus-wiki:`).
- **Transport & Headers**: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `HttpOnly` / `SameSite=Lax` cookies.
