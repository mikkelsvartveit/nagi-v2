<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

# Nagi

Back-to-basics, mobile-first photo-sharing app: posts with up to 10 photos, likes, follows (private accounts approve requests), activity feed, user search. Port of the PocketBase + SvelteKit app at `mikkelsvartveit/nagi`, keeping its look and behavior.

## Stack

TanStack Start (React, SSR) on Nitro, Drizzle + SQLite (better-sqlite3), Better Auth (email/password + `username` plugin), Tailwind v4 + shadcn/ui, sharp for image processing. Tooling is Vite+ (`vp`); see the Vite+ section above.

## Layout

Monorepo with pnpm workspaces:

- `apps/web/` – TanStack Start web app and shared REST API (`@nagi/web`):
  - `src/db/schema.ts` – tables. Migrations live in `drizzle/` and run on startup (`src/db/index.ts`). Generate with `pnpm db:generate`; never use `drizzle-kit push`.
  - `src/lib/nagi.server.ts` – all domain logic and authorization (who can see/like/follow what), as plain functions taking `db`. Tested in `nagi.server.test.ts`.
  - `src/lib/nagi.functions.ts` – server functions wrapping the domain logic with the session user.
  - `src/api/` – shared Hono OpenAPI v1 REST API (`/api/v1/...`), forwarded from `src/routes/api/v1/$.ts`. Exported to `packages/api-spec/openapi.json` via `pnpm api:gen`.
  - `src/routes/api/posts.ts`, `src/routes/api/avatar.ts` – multipart uploads (cookie or Better Auth Bearer token). `src/routes/media/$.ts` serves processed images.
  - `src/lib/auth.ts` – Better Auth config with `username` and `bearer()` plugins. When email is configured, sign-in requires a verified email and password reset is available; links are sent via Resend (`src/lib/email.server.ts`).
  - `src/lib/post-email.server.ts` – after a post is created, emails accepted followers with a verified email who haven't turned off `emailNewPosts` (profile setting, on by default).
  - `src/lib/media.server.ts` – images are re-encoded to WebP (EXIF stripped) and stored under `UPLOADS_DIR` by random key; the DB stores keys, `mediaUrl()` builds URLs.
  - `src/lib/password.ts` – verifies Better Auth's scrypt hashes plus bcrypt hashes of accounts imported from the legacy PocketBase app.
  - Client components import types from `src/lib/types.ts`, never from `*.server.ts`.
- `apps/desktop/` – Native cross-platform desktop app built with Rust and Rune (`@nagi/desktop`), with `crates/app-core` holding the `progenitor`-generated OpenAPI client, OS keychain token storage (`keyring`), and multipart/media client.
- `apps/ios/` – Native SwiftUI iOS app (`@nagi/ios`) defined via XcodeGen (`project.yml`), importing the local `AppCore` SwiftPM package with Apple's `swift-openapi-generator` client, Keychain bearer token storage, and multipart uploads.
- `packages/api-spec/` – Generated `openapi.json` contract shared between web and native clients.

## Commands

- `pnpm dev` – web dev server on port 3017
- `pnpm check` / `pnpm test` – format, lint, typecheck (`@nagi/web`) / web, desktop, and iOS (`AppCore`) tests
- `pnpm api:gen` – regenerate `packages/api-spec/openapi.json` and refresh native clients
- `cd apps/desktop && rune dev` – run desktop app with live reload
- `cd apps/desktop && rune bundle --format app` – build release macOS `.app` bundle
- `cd apps/ios && xcodegen generate` – regenerate `Nagi.xcodeproj` from `project.yml`
- `pnpm --filter @nagi/ios test` / `pnpm --filter @nagi/ios build` – run `AppCore` Swift tests / build iOS Simulator app

## Environment

`DATABASE_URL`, `UPLOADS_DIR`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM` (see `.env.example`). Without `RESEND_API_KEY`, email verification and password reset are disabled (`emailEnabled`). In production both data paths live on the `/data` volume. Production (Coolify) builds from the same `Dockerfile` that self-hosters use; keep it and the self-hosting section of README.md in sync with env var changes.
