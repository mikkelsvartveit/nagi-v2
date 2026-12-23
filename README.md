# Nagi

A back-to-basics, mobile-first photo-sharing social media app. Share posts with up to 10 photos, like posts, and follow friends; private accounts approve follow requests.

Built with SvelteKit 3, Drizzle (SQLite), Better Auth, Hono OpenAPI, Bits UI, and Tailwind CSS. This is a port of [mikkelsvartveit/nagi](https://github.com/mikkelsvartveit/nagi) (SvelteKit + PocketBase).

## Development

```bash
cp .env.example apps/web/.env.local
pnpm install
pnpm dev          # http://localhost:3017
pnpm check        # svelte-check --tsgo
pnpm lint         # prettier + eslint
pnpm test         # web + iOS + Android tests
pnpm api:gen      # regenerate packages/api-spec/openapi.json
```

### iOS app

The native SwiftUI iOS app lives in `apps/ios/` with networking and domain logic in the local `AppCore` SwiftPM package:

```bash
cd apps/ios
xcodegen generate             # generates Nagi.xcodeproj from project.yml
swift test --package-path AppCore
open Nagi.xcodeproj           # run on simulator or device
```

Pass `--demo` as a launch argument in Xcode to preview the app offline with sample photography.

### Android app

Open `apps/android/` in Android Studio, or set `JAVA_HOME` (JDK 17 or 21) and `ANDROID_HOME` (Android SDK 36) and run:

```bash
pnpm --filter @nagi/android test
pnpm --filter @nagi/android build   # apps/android/app/build/outputs/apk/debug/app-debug.apk
cd apps/android
./gradlew :app:installDebug         # connected device or emulator, Android 8.0+
```

Gradle generates the Kotlin client from `packages/api-spec/openapi.json` before building. Tap `nagi.social` on the sign-in screen to choose a self-hosted HTTPS server. For a local debug build, run `adb reverse tcp:3017 tcp:3017` and use `http://localhost:3017`.

## Self-hosting

Nagi is a single Node.js server with an SQLite database and images stored on disk. Everything it persists lives in one directory (`/data` in the Docker image), so a single volume is all you need. Database migrations run automatically on startup.

### Configuration

| Variable             | Required | Description                                                                                                                                                                                |
| -------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `BETTER_AUTH_URL`    | Yes      | The public URL users reach Nagi at, e.g. `https://nagi.example.com`. Used for auth, email links and share previews.                                                                        |
| `BETTER_AUTH_SECRET` | Yes      | Random secret for signing sessions. Generate one with `openssl rand -base64 32`.                                                                                                           |
| `RESEND_API_KEY`     | No       | [Resend](https://resend.com) API key for sending emails. When set, new accounts must verify their email and users can reset forgotten passwords. Without it, both features are turned off. |
| `EMAIL_FROM`         | No       | Sender address, e.g. `Nagi <nagi@example.com>`. Must be on a domain verified in Resend. Defaults to Resend's test sender, which can only deliver to your own Resend account's address.     |
| `MODERATION_EMAIL`   | No       | Monitored inbox for report alerts. Requires Resend. Reports are saved even without email. |
| `DATABASE_URL`       | No       | Path to the SQLite database file. Defaults to `/data/nagi.db` in Docker and `data/nagi.db` otherwise.                                                                                      |
| `UPLOADS_DIR`        | No       | Directory for uploaded images. Defaults to `/data/uploads` in Docker and `data/uploads` otherwise.                                                                                         |
| `PORT`               | No       | Port the server listens on. Defaults to `3000`.                                                                                                                                            |
| `BODY_SIZE_LIMIT`    | No       | Maximum request size. Use `160M` (the Docker default) for ten 15 MB photos plus multipart overhead. Set the reverse proxy's limit at least as high. |

Without email, anyone can sign up with any address and there is no way to recover a forgotten password.

### Moderation

New uploads are screened locally on the server with NSFWJS. Text is checked for abusive phrases. Review reports promptly, including when email delivery fails. From the app container, run `node moderate.mjs list`, then `node moderate.mjs show REPORT_ID`. Treat the output and media links as private. Use `dismiss REPORT_ID` to close a report, `remove REPORT_ID` to permanently remove a reported post and its files, or `suspend REPORT_ID` to revoke sessions, remove social connections and prevent sign-in by the reported account. Run these actions with the same `node moderate.mjs` prefix. Suspension closes all reports against the account; remove violating posts first if needed.

Self-hosters should publish their own contact and privacy details in `apps/web/static/privacy.html`.

### Docker

```bash
docker build -t nagi .
docker run -d --name nagi --restart unless-stopped \
  -p 3000:3000 \
  -v nagi-data:/data \
  -e BETTER_AUTH_URL=https://nagi.example.com \
  -e BETTER_AUTH_SECRET="$(openssl rand -base64 32)" \
  -e RESEND_API_KEY=re_... \
  -e EMAIL_FROM="Nagi <nagi@example.com>" \
  nagi
```

Keep `BETTER_AUTH_SECRET` the same across restarts, or everyone gets signed out. To update, pull the latest code, rebuild the image and recreate the container with the same volume.

### Without Docker

Requires Node.js 24+ and pnpm.

```bash
pnpm install
pnpm build
BODY_SIZE_LIMIT=160M BETTER_AUTH_URL=https://nagi.example.com BETTER_AUTH_SECRET=... pnpm start
```

Run it from the repo root (or `apps/web`), since migrations are resolved automatically from `drizzle/`.

### HTTPS and backups

Put Nagi behind a reverse proxy that terminates HTTPS (Caddy, nginx, Traefik, ...) and forwards to port 3000. `BETTER_AUTH_URL` must match the public HTTPS URL exactly.

To back up, copy the data directory while the server is stopped, or use `sqlite3 nagi.db ".backup backup.db"` for a live copy of the database alongside the `uploads` directory.
