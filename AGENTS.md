# Nagi

Back-to-basics, mobile-first photo-sharing app: posts with up to 10 photos, likes, follows (private accounts approve requests), activity feed, user search. Port of the PocketBase + SvelteKit app at `mikkelsvartveit/nagi`, keeping its look and behavior.

## Stack

SvelteKit 3 (Svelte 5 runes + async Svelte + remote functions) on `@sveltejs/adapter-node`, Drizzle + SQLite (`better-sqlite3`), Better Auth (email/password + `username` + `bearer()` plugins), Tailwind v4 + Bits UI, Hono + `@hono/zod-openapi`, Sharp for image processing, ESLint, Prettier, Vitest, and `svelte-check --tsgo`.

## Layout

Monorepo with pnpm workspaces:

- `apps/web/` – SvelteKit 3 web app and shared REST API (`@nagi/web`):
  - `src/env.ts` – SvelteKit 3 runtime environment variable definitions (`$app/env/private`).
  - `src/hooks.server.ts` – runs Drizzle migrations on startup (`init`) and handles Better Auth sessions/cookies (`svelteKitHandler`).
  - `src/lib/server/db/schema.ts` – tables. Migrations live in `drizzle/` and run on startup (`src/lib/server/db/index.ts`). Generate with `pnpm db:generate`; never use `drizzle-kit push`.
  - `src/lib/server/nagi.ts` – all domain logic and authorization (who can see/like/follow what), as plain functions taking `db`. Tested in `src/lib/server/nagi.test.ts`.
  - `src/api/` – Hono OpenAPI v1 REST API (`/api/v1/...`) for native/external clients, forwarded from `src/routes/api/v1/[...path]/+server.ts` and sharing all domain logic in `src/lib/server/nagi.ts`. Exported to `packages/api-spec/openapi.json` via `pnpm api:gen` (native Node 24).
  - `src/lib/nagi.remote.ts` – SvelteKit remote functions (`query`, `command`) for the web UI, calling `src/lib/server/nagi.ts` directly with `event.locals.user` and single-flight refreshes.
  - `src/routes/api/posts/+server.ts`, `src/routes/api/avatar/+server.ts` – multipart uploads (cookie or Better Auth Bearer token). `src/routes/media/[...path]/+server.ts` serves processed images, and `src/routes/og/[token]/+server.ts` renders OG share previews.
  - `src/lib/server/auth.ts` – Better Auth config with `username`, `bearer()`, and `sveltekitCookies(getRequestEvent)` (last). When email is configured, sign-in requires a verified email and password reset is available; links are sent via Resend (`src/lib/server/email.ts`).
  - `src/lib/server/post-email.ts` – after a post is created, emails accepted followers with a verified email who haven't turned off `emailNewPosts` (settings toggle, on by default).
  - `src/lib/server/media.ts` – images are re-encoded to WebP (EXIF stripped) and stored under `UPLOADS_DIR` by random key; the DB stores keys, `mediaUrl()` builds URLs.
  - `src/lib/server/password.ts` – verifies Better Auth's scrypt hashes plus bcrypt hashes of accounts imported from the legacy PocketBase app.
  - Client components import shared types from `#lib/types.ts`, never from `#lib/server/*`.
- `apps/ios/` – Native SwiftUI iOS app (`@nagi/ios`) defined via XcodeGen (`project.yml`), importing the local `AppCore` SwiftPM package with Apple's `swift-openapi-generator` client, Keychain bearer token storage, and multipart uploads.
- `apps/android/` – Native Jetpack Compose app (`@nagi/android`) with Navigation 3, a Gradle-generated Kotlin/Ktor OpenAPI client, Android Keystore session encryption and system photo picker uploads.
- `packages/api-spec/` – Generated `openapi.json` contract shared between web and native clients.

## Mobile versioning

- Keep iOS and Android versions in sync. Update `apps/ios/project.yml` and `apps/android/app/build.gradle.kts` in the same commit, even for a release that changes only one platform.
- Use the same `major.minor.patch` version for `MARKETING_VERSION` and `versionName`, and the same integer build number for `CURRENT_PROJECT_VERSION` and `versionCode`.
- Increment the shared build number for each new build distributed to users. Local builds, reinstalls, and signing renewals need no version or build number change.

## Commands

- `pnpm dev` – web dev server on port 3017
- `pnpm check` – `svelte-kit sync && svelte-check --tsconfig ./tsconfig.json --tsgo`
- `pnpm lint` / `pnpm format` – Prettier + ESLint (`@nagi/web`)
- `pnpm test` – web (Vitest), iOS (`AppCore`) and Android unit tests
- `pnpm build` / `pnpm start` – build and run the compiled Node server (`node build`)
- `pnpm api:gen` – regenerate `packages/api-spec/openapi.json` and refresh native clients
- `cd apps/ios && xcodegen generate` – regenerate `Nagi.xcodeproj` from `project.yml`
- `pnpm --filter @nagi/ios test` / `pnpm --filter @nagi/ios build` – run `AppCore` Swift tests / build iOS Simulator app
- `pnpm --filter @nagi/android test` / `pnpm --filter @nagi/android build` – run Kotlin tests / build the debug APK (JDK 17 or 21, Android SDK 36)

## Environment

`DATABASE_URL`, `UPLOADS_DIR`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM` (see `.env.example`). Without `RESEND_API_KEY`, email verification and password reset are disabled. In production both data paths live on the `/data` volume. Production (Coolify) builds from the same `Dockerfile` that self-hosters use; keep it and the self-hosting section of README.md in sync with env var changes.
