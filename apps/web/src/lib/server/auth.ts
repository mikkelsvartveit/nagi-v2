import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { bearer, username } from 'better-auth/plugins';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { eq } from 'drizzle-orm';
import { getRequestEvent } from '$app/server';
import { BETTER_AUTH_SECRET, BETTER_AUTH_URL, ORIGIN } from '$app/env/private';

import { getDb } from './db/index.ts';
import * as schema from './db/schema.ts';
import { actionEmail, isEmailEnabled, sendEmail } from './email.ts';
import { verifyPassword } from './password.ts';
import { violatesRules } from './nagi.ts';
import { APIError } from 'better-auth/api';

export const USERNAME_PATTERN = /^[a-z0-9_]+$/;

function createAuth() {
	const db = getDb();
	const emailEnabled = isEmailEnabled();

	return betterAuth({
		baseURL: BETTER_AUTH_URL || ORIGIN || undefined,
		secret: BETTER_AUTH_SECRET || undefined,
		database: drizzleAdapter(db, { provider: 'sqlite', schema }),
		databaseHooks: {
			user: {
				create: {
					before: async (data) => {
						if (violatesRules(data.name) || data.image)
							throw new APIError('BAD_REQUEST', {
								message: 'Invalid profile. Check the community rules.'
							});
					}
				},
				update: {
					before: async (data) => {
						if ((data.name && violatesRules(data.name)) || data.image !== undefined)
							throw new APIError('BAD_REQUEST', {
								message: 'Invalid profile. Check the community rules.'
							});
					}
				}
			},
			session: {
				create: {
					before: async (data) => {
						if (
							db.select().from(schema.user).where(eq(schema.user.id, data.userId)).get()?.suspended
						)
							throw new APIError('FORBIDDEN', {
								message: 'Account suspended. Contact support to appeal.'
							});
					}
				}
			}
		},
		emailAndPassword: {
			enabled: true,
			minPasswordLength: 8,
			password: { verify: verifyPassword },
			requireEmailVerification: emailEnabled,
			revokeSessionsOnPasswordReset: true,
			// The reset link was delivered to the inbox, which proves ownership.
			onPasswordReset: async ({ user }) => {
				await db
					.update(schema.user)
					.set({ emailVerified: true })
					.where(eq(schema.user.id, user.id));
			},
			// Not awaited, so response timing doesn't reveal whether the account exists.
			sendResetPassword: emailEnabled
				? ({ user, url }) => {
						void sendEmail(
							user.email,
							'Reset your Nagi password',
							actionEmail({
								heading: 'Reset your password',
								body: 'Someone asked to reset the password for your Nagi account. Click the button below to choose a new one. The link expires in 1 hour.',
								buttonText: 'Reset password',
								url,
								footer:
									"If you didn't ask for this, you can ignore this email. Your password won't change."
							})
						);
						return Promise.resolve();
					}
				: undefined
		},
		emailVerification: {
			sendOnSignUp: emailEnabled,
			sendOnSignIn: emailEnabled,
			autoSignInAfterVerification: true,
			expiresIn: 60 * 60 * 24,
			sendVerificationEmail: ({ user, url }) => {
				void sendEmail(
					user.email,
					'Verify your email for Nagi',
					actionEmail({
						heading: 'Verify your email',
						body: 'Confirm your email address to finish setting up your Nagi account. The link expires in 24 hours.',
						buttonText: 'Verify email',
						url,
						footer: "If you didn't create a Nagi account, you can ignore this email."
					})
				);
				return Promise.resolve();
			}
		},
		user: {
			additionalFields: {
				bio: { type: 'string', required: false, defaultValue: '', input: false },
				isPublic: { type: 'boolean', required: false, defaultValue: false, input: false }
			}
		},
		plugins: [
			username({
				minUsernameLength: 3,
				maxUsernameLength: 20,
				usernameValidator: (value) => USERNAME_PATTERN.test(value) && !violatesRules(value),
				usernameNormalization: false,
				displayUsername: false
			}),
			bearer(),
			sveltekitCookies(getRequestEvent) // Must be last in plugins
		]
	});
}

type AuthInstance = ReturnType<typeof createAuth>;
let authInstance: AuthInstance | null = null;

export function getAuth(): AuthInstance {
	if (!authInstance) authInstance = createAuth();
	return authInstance;
}
