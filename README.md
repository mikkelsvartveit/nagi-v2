# Nagi

A back-to-basics, mobile-first photo-sharing social media app. Share posts with up to 10 photos, like posts, and follow friends; private accounts approve follow requests.

Built with TanStack Start, Drizzle (SQLite), Better Auth and Tailwind. This is a port of [mikkelsvartveit/nagi](https://github.com/mikkelsvartveit/nagi) (SvelteKit + PocketBase).

## Development

```bash
cp .env.example .env.local
pnpm install
pnpm dev          # http://localhost:3017
vp check          # format, lint, typecheck
vp test run       # unit tests
```

## Importing data from the PocketBase version

```bash
DATABASE_URL=data/nagi.db UPLOADS_DIR=data/uploads pnpm import:pocketbase path/to/pb_data
```

Imports users (passwords keep working), posts with re-encoded images, likes and follows. Records that already exist are skipped, so it is safe to re-run.

## Deployment

Deployed on Coolify with Railpack (`pnpm build`, `pnpm start`). Mount a volume at `/data` and set `DATABASE_URL=/data/nagi.db`, `UPLOADS_DIR=/data/uploads`, `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET`. Migrations run on startup.
