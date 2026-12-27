#!/usr/bin/env bash
set -euo pipefail

echo "1/4 Building shared, web, and api packages..."
pnpm build

echo "2/4 Applying remote D1 migrations..."
npx wrangler d1 migrations apply nexus-db --remote

echo "3/4 Deploying NEXUS Worker + Static Assets to Cloudflare..."
npx wrangler deploy

echo "Deployment complete."
