import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import * as schema from "./schema.ts";

export type DB = BetterSQLite3Database<typeof schema>;

const url = process.env.DATABASE_URL ?? "data/nagi.db";
mkdirSync(dirname(url), { recursive: true });

const sqlite = new Database(url);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db: DB = drizzle(sqlite, { schema });

function resolveMigrationsFolder() {
  if (process.env.MIGRATIONS_DIR) return process.env.MIGRATIONS_DIR;
  for (const candidate of ["drizzle", "apps/web/drizzle"]) {
    if (existsSync(resolve(candidate, "meta/_journal.json"))) return candidate;
  }
  return "drizzle";
}

// Apply pending migrations on startup so each deploy is self-migrating.
migrate(db, { migrationsFolder: resolveMigrationsFolder() });
