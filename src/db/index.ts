import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { backfillImageSizes } from "../lib/media.server.ts";
import * as schema from "./schema.ts";

export type DB = BetterSQLite3Database<typeof schema>;

const url = process.env.DATABASE_URL ?? "data/nagi.db";
mkdirSync(dirname(url), { recursive: true });

const sqlite = new Database(url);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db: DB = drizzle(sqlite, { schema });

// Apply pending migrations on startup so each deploy is self-migrating.
migrate(db, { migrationsFolder: process.env.MIGRATIONS_DIR ?? "drizzle" });

backfillImageSizes(db).catch((error) => console.error("Image size backfill failed:", error));
