import { defineEnvVars } from '@sveltejs/kit/env';

const optionalString = (value: string | undefined) => value ?? '';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'Path to the SQLite database file (defaults to data/nagi.db).',
		schema: optionalString
	},
	UPLOADS_DIR: {
		description: 'Directory for uploaded images (defaults to data/uploads).',
		schema: optionalString
	},
	MIGRATIONS_DIR: {
		description: 'Optional override for the Drizzle migrations directory.',
		schema: optionalString
	},
	BETTER_AUTH_URL: {
		description: 'Public URL users reach Nagi at, e.g. https://nagi.mikkel.cloud.',
		schema: optionalString
	},
	ORIGIN: {
		description: 'Optional app origin fallback when BETTER_AUTH_URL is unset.',
		schema: optionalString
	},
	BETTER_AUTH_SECRET: {
		description: 'Random 32+ character secret used by Better Auth to sign sessions.',
		schema: optionalString
	},
	RESEND_API_KEY: {
		description: 'Resend API key for email verification, password resets, and post notifications.',
		schema: optionalString
	},
	EMAIL_FROM: {
		description: 'Sender address on a verified Resend domain.',
		schema: optionalString
	}
});
