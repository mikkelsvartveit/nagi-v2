# Nagi

A back-to-basics, mobile-first photo-sharing social media app. Share posts with up to 10 photos, like posts, and follow friends; private accounts approve follow requests.

Built with TanStack Start, Drizzle (SQLite), Better Auth and Tailwind. This is a port of [mikkelsvartveit/nagi](https://github.com/mikkelsvartveit/nagi) (SvelteKit + PocketBase).

## Development

```bash
cp .env.example apps/web/.env.local
pnpm install
pnpm dev          # http://localhost:3017
pnpm check        # format, lint, typecheck
pnpm test         # web + desktop + iOS tests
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

### Desktop app

The native desktop app lives in `apps/desktop/` (built with Rust and [Rune](https://github.com/anomalyco/rune)):

```bash
cd apps/desktop
rune check
cargo test --workspace
rune dev                     # launch locally
rune bundle --format app     # build Nagi.app bundle
```

## Self-hosting

Nagi is a single Node.js server with an SQLite database and images stored on disk. Everything it persists lives in one directory (`/data` in the Docker image), so a single volume is all you need. Database migrations run automatically on startup.

### Configuration

| Variable             | Required | Description                                                                                                                                                                                |
| -------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `BETTER_AUTH_URL`    | Yes      | The public URL users reach Nagi at, e.g. `https://nagi.example.com`. Used for auth, email links and share previews.                                                                        |
| `BETTER_AUTH_SECRET` | Yes      | Random secret for signing sessions. Generate one with `openssl rand -base64 32`.                                                                                                           |
| `RESEND_API_KEY`     | No       | [Resend](https://resend.com) API key for sending emails. When set, new accounts must verify their email and users can reset forgotten passwords. Without it, both features are turned off. |
| `EMAIL_FROM`         | No       | Sender address, e.g. `Nagi <nagi@example.com>`. Must be on a domain verified in Resend. Defaults to Resend's test sender, which can only deliver to your own Resend account's address.     |
| `DATABASE_URL`       | No       | Path to the SQLite database file. Defaults to `/data/nagi.db` in Docker and `data/nagi.db` otherwise.                                                                                      |
| `UPLOADS_DIR`        | No       | Directory for uploaded images. Defaults to `/data/uploads` in Docker and `data/uploads` otherwise.                                                                                         |
| `PORT`               | No       | Port the server listens on. Defaults to `3000`.                                                                                                                                            |

Without email, anyone can sign up with any address and there is no way to recover a forgotten password.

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

Requires Node.js 22+ and pnpm.

```bash
pnpm install
pnpm build
BETTER_AUTH_URL=https://nagi.example.com BETTER_AUTH_SECRET=... pnpm start
```

Run it from the repo root, since migrations are read from `drizzle/`.

### HTTPS and backups

Put Nagi behind a reverse proxy that terminates HTTPS (Caddy, nginx, Traefik, ...) and forwards to port 3000. `BETTER_AUTH_URL` must match the public HTTPS URL exactly.

To back up, copy the data directory while the server is stopped, or use `sqlite3 nagi.db ".backup backup.db"` for a live copy of the database alongside the `uploads` directory.
