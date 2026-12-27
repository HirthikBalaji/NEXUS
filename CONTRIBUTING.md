# Contributing to NEXUS

Thank you for helping improve NEXUS!

## Principles

1. **Zero-Cost Compatibility**: Every feature and dependency must remain compatible with free-tier Cloudflare Workers + D1 and open-source client storage without introducing required paid subscriptions.
2. **Calm UX First**: Keep interfaces uncluttered, keyboard-accessible, and consistent with the centralized design tokens in [apps/web/src/styles/tokens.css](apps/web/src/styles/tokens.css).
3. **Data Safety & Portability**: Never silently overwrite unsynced edits; preserve Markdown/JSON exportability.

## Development Workflow

```bash
# Install dependencies (Node >= 22.19, pnpm 12+)
pnpm install

# Copy local environment template
cp .dev.vars.example .dev.vars

# Apply local D1 migrations
npx wrangler d1 migrations apply nexus-db --local

# Start frontend + Worker API in parallel
pnpm dev
```

## Required Checks Before Opening a PR

```bash
pnpm typecheck
pnpm build
pnpm test
```

If your changes touch API endpoints, D1 migrations, or sync logic, also run the integration and E2E suites against a local Wrangler instance:

```bash
pnpm test:integration
pnpm test:e2e
```
