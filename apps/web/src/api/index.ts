import { BETTER_AUTH_URL, ORIGIN } from '$app/env/private';

import { getAuth } from '#lib/server/auth.ts';
import { getDb } from '#lib/server/db/index.ts';
import { isEmailEnabled, sendEmail } from '#lib/server/email.ts';
import { deleteMedia } from '#lib/server/media.ts';
import { createApiApp, type ApiAuth, type AuthResult } from './app.ts';

function authErrorMessage(code: string | undefined, fallback?: string): string {
	switch (code) {
		case 'INVALID_EMAIL_OR_PASSWORD':
			return 'Invalid email or password';
		case 'EMAIL_NOT_VERIFIED':
			return 'Verify your email before signing in. We sent a new verification link.';
		case 'USER_ALREADY_EXISTS':
		case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
			return 'An account with this email already exists';
		case 'USERNAME_IS_ALREADY_TAKEN':
		case 'USERNAME_IS_ALREADY_TAKEN_PLEASE_TRY_ANOTHER':
			return 'That username is already taken';
		case 'PASSWORD_TOO_SHORT':
			return 'Password must be at least 8 characters';
		case 'INVALID_EMAIL':
			return 'Invalid email address';
		default:
			return fallback ?? 'Something went wrong. Please try again.';
	}
}

async function parseAuthResponse(res: Response, allowUnverified = false): Promise<AuthResult> {
	const data = (await res.json().catch(() => null)) as {
		token?: string | null;
		user?: { id: string };
		code?: string;
		message?: string;
	} | null;

	if (!res.ok || !data?.user?.id) {
		return {
			ok: false,
			message: authErrorMessage(data?.code, data?.message),
			code: data?.code
		};
	}

	const token = res.headers.get('set-auth-token') ?? data.token ?? null;
	if (!token) {
		if (allowUnverified) {
			return {
				ok: true,
				token: null,
				requiresVerification: true,
				userId: data.user.id
			};
		}
		return { ok: false, message: 'Could not create a session. Please try again.' };
	}

	return {
		ok: true,
		token,
		requiresVerification: false,
		userId: data.user.id
	};
}

const liveAuth: ApiAuth = {
	async getSessionUserId(headers) {
		const session = await getAuth().api.getSession({ headers });
		return session?.user.id ?? null;
	},
	async signInEmail(email, password) {
		const res = await getAuth().api.signInEmail({
			body: { email, password, callbackURL: '/verify-email' },
			asResponse: true
		});
		return parseAuthResponse(res);
	},
	async signUpEmail(input) {
		const res = await getAuth().api.signUpEmail({
			body: {
				username: input.username,
				name: input.name,
				email: input.email,
				password: input.password,
				callbackURL: '/verify-email'
			},
			asResponse: true
		});
		return parseAuthResponse(res, true);
	},
	async signOut(headers) {
		await getAuth().api.signOut({ headers });
	}
};

export const api = createApiApp({
	getDb,
	getAuth: () => liveAuth,
	emailEnabled: isEmailEnabled,
	deleteMedia,
	async notifyReport(id) {
		const recipient = process.env.MODERATION_EMAIL;
		if (!recipient || !isEmailEnabled()) return console.warn('Report awaiting review:', id);
		const text = `A Nagi report needs review. Run in the server container: node moderate.mjs show ${id}`;
		await sendEmail(recipient, 'Nagi safety report', { text, html: `<p>${text}</p>` });
	},
	baseUrl: (requestUrl) => BETTER_AUTH_URL || ORIGIN || new URL(requestUrl).origin
});
