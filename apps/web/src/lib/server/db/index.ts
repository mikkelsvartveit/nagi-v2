import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { DATABASE_URL, MIGRATIONS_DIR } from '$app/env/private';

import * as schema from './schema.ts';

export type DB = BetterSQLite3Database<typeof schema>;

let instance: DB | null = null;

function resolveMigrationsFolder() {
	if (MIGRATIONS_DIR) return MIGRATIONS_DIR;
	for (const candidate of ['drizzle', 'apps/web/drizzle']) {
		if (existsSync(resolve(candidate, 'meta/_journal.json'))) return candidate;
	}
	return 'drizzle';
}

export function getDb(): DB {
	if (instance) return instance;
	const url = DATABASE_URL || 'data/nagi.db';
	mkdirSync(dirname(url), { recursive: true });
	const sqlite = new Database(url);
	sqlite.pragma('journal_mode = WAL');
	sqlite.pragma('foreign_keys = ON');
	instance = drizzle(sqlite, { schema });
	// Apply pending migrations on startup so each deploy is self-migrating.
	migrate(instance, { migrationsFolder: resolveMigrationsFolder() });
	return instance;
}
