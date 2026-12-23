import Database from 'better-sqlite3';
import { hashPassword } from 'better-auth/crypto';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { beforeEach, describe, expect, test } from 'vitest';

import * as schema from '#lib/server/db/schema.ts';
import * as nagi from '#lib/server/nagi.ts';
import { buildOpenAPIDocument, createApiApp, type ApiAuth } from './app.ts';

function setup() {
	const sqlite = new Database(':memory:');
	sqlite.pragma('foreign_keys = ON');
	const db = drizzle(sqlite, { schema });
	migrate(db, { migrationsFolder: 'drizzle' });
	const users: [string, boolean][] = [
		['alice', false],
		['bob', false],
		['carol', true]
	];
	for (const [id, isPublic] of users) {
		db.insert(schema.user)
			.values({ id, username: id, name: id.toUpperCase(), email: `${id}@example.com`, isPublic })
			.run();
	}
	return db;
}

function fakeAuth(): ApiAuth {
	return {
		getSessionUserId(headers) {
			const auth = headers.get('authorization');
			if (!auth?.startsWith('Bearer ')) return Promise.resolve(null);
			const token = auth.slice('Bearer '.length).trim();
			return Promise.resolve(token.startsWith('tok_') ? token.slice(4) : null);
		},
		signInEmail(email, password) {
			if (password !== 'password123') {
				return Promise.resolve({
					ok: false,
					message: 'Invalid email or password',
					code: 'INVALID_EMAIL_OR_PASSWORD'
				});
			}
			const userId = email.split('@')[0];
			return Promise.resolve({
				ok: true,
				token: `tok_${userId}`,
				requiresVerification: false,
				userId
			});
		},
		signUpEmail(input) {
			return Promise.resolve({
				ok: true,
				token: `tok_${input.username}`,
				requiresVerification: false,
				userId: 'alice'
			});
		},
		signOut() {
			return Promise.resolve();
		}
	};
}

let db: ReturnType<typeof setup>;
let deletedKeys: string[];
let app: ReturnType<typeof createApiApp>;

beforeEach(() => {
	db = setup();
	deletedKeys = [];
	app = createApiApp({
		getDb: () => db,
		getAuth: fakeAuth,
		emailEnabled: true,
		deleteMedia: (keys) => {
			deletedKeys.push(...keys);
			return Promise.resolve();
		},
		baseUrl: () => 'https://nagi.social'
	});
});

const authHeaders = (userId: string) => ({
	Authorization: `Bearer tok_${userId}`,
	'Content-Type': 'application/json'
});

describe('api v1', () => {
	test('deleting an account requires its password and cleans up media, sessions, links and relationships', async () => {
		db.insert(schema.account)
			.values({
				id: 'a',
				userId: 'alice',
				accountId: 'alice',
				providerId: 'credential',
				password: await hashPassword('sample-password')
			})
			.run();
		db.insert(schema.session)
			.values({ id: 's', userId: 'alice', token: 'test', expiresAt: new Date() })
			.run();
		nagi.setAvatar(db, 'alice', 'avatar');
		const id = nagi.createPost(db, 'alice', {
			images: [{ key: 'photo', width: 1, height: 1 }],
			caption: '',
			location: ''
		});
		const token = nagi.enableSharing(db, 'alice', id);
		nagi.followUser(db, 'alice', 'carol');
		const remove = (password: string) =>
			app.request('/api/v1/me/delete', {
				method: 'POST',
				headers: authHeaders('alice'),
				body: JSON.stringify({ password })
			});
		expect((await remove('wrong')).status).toBe(400);
		expect(nagi.getSharedPost(db, token)).not.toBeNull();
		expect((await remove('sample-password')).status).toBe(200);
		expect(deletedKeys.sort()).toEqual(['avatar', 'photo']);
		expect(nagi.getSharedPost(db, token)).toBeNull();
		expect(nagi.getUser(db, 'alice')).toBeNull();
		expect(db.select().from(schema.session).all()).toEqual([]);
		expect(db.select().from(schema.account).all()).toEqual([]);
		expect(nagi.listFollowers(db, 'carol').followers).toEqual([]);
	});
	test('rejects unauthenticated requests to protected routes', async () => {
		const res = await app.request('/api/v1/feed');
		expect(res.status).toBe(401);
	});

	test('signs in and returns viewer with bearer token', async () => {
		const login = await app.request('/api/v1/auth/sign-in', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email: 'alice@example.com', password: 'password123' })
		});
		expect(login.status).toBe(200);
		const session = (await login.json()) as { token: string; user: { username: string } };
		expect(session.token).toBe('tok_alice');
		expect(session.user.username).toBe('alice');

		const me = await app.request('/api/v1/me', {
			headers: { Authorization: `Bearer ${session.token}` }
		});
		expect(me.status).toBe(200);
		const viewer = (await me.json()) as { user: { id: string }; badgeCount: number };
		expect(viewer.user.id).toBe('alice');
		expect(viewer.badgeCount).toBe(0);
	});

	test('feed, likes, sharing, and deleting posts', async () => {
		const postId = nagi.createPost(db, 'alice', {
			images: [{ key: 'abc123', width: 800, height: 600 }],
			caption: 'Morning fog',
			location: 'Oslo'
		});

		const feedRes = await app.request('/api/v1/feed', { headers: authHeaders('alice') });
		expect(feedRes.status).toBe(200);
		const feed = (await feedRes.json()) as { posts: { id: string; liked: boolean }[] };
		expect(feed.posts).toHaveLength(1);
		expect(feed.posts[0].id).toBe(postId);
		expect(feed.posts[0].liked).toBe(false);

		const likeRes = await app.request(`/api/v1/posts/${postId}/like`, {
			method: 'PUT',
			headers: authHeaders('alice'),
			body: JSON.stringify({ liked: true })
		});
		expect(likeRes.status).toBe(200);
		expect(await likeRes.json()).toEqual({ liked: true });

		const shareRes = await app.request(`/api/v1/posts/${postId}/share`, {
			method: 'POST',
			headers: authHeaders('alice')
		});
		expect(shareRes.status).toBe(200);
		const share = (await shareRes.json()) as { shareToken: string; shareUrl: string };
		expect(share.shareUrl).toBe(`https://nagi.social/s/${share.shareToken}`);

		const disableRes = await app.request(`/api/v1/posts/${postId}/share`, {
			method: 'DELETE',
			headers: authHeaders('alice')
		});
		expect(disableRes.status).toBe(200);

		const delRes = await app.request(`/api/v1/posts/${postId}`, {
			method: 'DELETE',
			headers: authHeaders('alice')
		});
		expect(delRes.status).toBe(200);
		expect(deletedKeys).toEqual(['abc123']);
	});

	test('search, profile, follow requests, and activity', async () => {
		const searchRes = await app.request('/api/v1/users/search?q=bo', {
			headers: authHeaders('alice')
		});
		expect(searchRes.status).toBe(200);
		const searchData = (await searchRes.json()) as { users: { username: string }[] };
		expect(searchData.users.map((u) => u.username)).toEqual(['bob']);

		const followRes = await app.request('/api/v1/users/bob/follow', {
			method: 'POST',
			headers: authHeaders('alice')
		});
		expect(followRes.status).toBe(200);
		expect(await followRes.json()).toEqual({ accepted: false });

		const activityRes = await app.request('/api/v1/activity', {
			headers: authHeaders('bob')
		});
		const activity = (await activityRes.json()) as {
			pendingRequests: { id: string; user: { username: string } }[];
		};
		expect(activity.pendingRequests).toHaveLength(1);
		expect(activity.pendingRequests[0].user.username).toBe('alice');

		const acceptRes = await app.request(
			`/api/v1/follow-requests/${activity.pendingRequests[0].id}/accept`,
			{ method: 'POST', headers: authHeaders('bob') }
		);
		expect(acceptRes.status).toBe(200);

		const followersRes = await app.request('/api/v1/profile/followers', {
			headers: authHeaders('bob')
		});
		const followers = (await followersRes.json()) as { followers: { username: string }[] };
		expect(followers.followers.map((u) => u.username)).toEqual(['alice']);
	});

	test('updates profile fields and settings', async () => {
		const res = await app.request('/api/v1/profile', {
			method: 'PATCH',
			headers: authHeaders('alice'),
			body: JSON.stringify({
				name: 'Alice N.',
				bio: 'Analog frames',
				isPublic: true,
				emailNewPosts: false
			})
		});
		expect(res.status).toBe(200);
		const data = (await res.json()) as {
			user: { name: string; bio: string; isPublic: boolean };
			emailNewPosts: boolean;
		};
		expect(data.user.name).toBe('Alice N.');
		expect(data.user.bio).toBe('Analog frames');
		expect(data.user.isPublic).toBe(true);
		expect(data.emailNewPosts).toBe(false);
	});

	test('exports a valid OpenAPI 3.1 document', () => {
		const doc = buildOpenAPIDocument();
		expect(doc.openapi).toBe('3.1.0');
		expect(Object.keys(doc.paths ?? {})).toContain('/api/v1/feed');
		expect(Object.keys(doc.paths ?? {})).toContain('/api/v1/auth/sign-in');
	});
});
