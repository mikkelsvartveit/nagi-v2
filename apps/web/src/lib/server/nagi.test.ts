import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { beforeEach, describe, expect, test } from 'vitest';

import * as schema from './db/schema.ts';
import * as nagi from './nagi.ts';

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

let db: ReturnType<typeof setup>;
beforeEach(() => {
	db = setup();
});

const post = (userId: string, caption = '') =>
	nagi.createPost(db, userId, {
		images: [{ key: 'k', width: 1, height: 1 }],
		caption,
		location: ''
	});

describe('community safety', () => {
	test('blocking removes connections and prevents discovery and interactions in either direction', () => {
		const id = post('carol');
		nagi.followUser(db, 'alice', 'carol');
		nagi.followUser(db, 'carol', 'alice');
		nagi.setLike(db, 'alice', id, true);
		nagi.setBlock(db, 'alice', 'carol', true);
		expect(nagi.listBlocked(db, 'alice')).toEqual([{ id: 'carol', username: 'carol' }]);
		expect(nagi.listFeed(db, 'alice')).toEqual([]);
		expect(nagi.getBadgeCount(db, 'alice')).toBe(0);
		expect(nagi.getBadgeCount(db, 'carol')).toBe(0);
		expect(nagi.getPost(db, 'alice', id)).toBeNull();
		expect(nagi.getPost(db, 'bob', id)).not.toBeNull();
		expect(() => nagi.setLike(db, 'alice', id, true)).toThrow(nagi.UserError);
		for (const [viewer, target] of [
			['alice', 'carol'],
			['carol', 'alice']
		]) {
			expect(nagi.getProfile(db, viewer, target)).toBeNull();
			expect(nagi.searchUsers(db, target, viewer)).toEqual([]);
			expect(() => nagi.followUser(db, viewer, target)).toThrow(nagi.UserError);
		}
		nagi.setBlock(db, 'carol', 'alice', false);
		expect(nagi.getPost(db, 'alice', id)).toBeNull();
		nagi.setBlock(db, 'alice', 'carol', false);
		expect(nagi.getPost(db, 'alice', id)?.liked).toBe(false);
		expect(nagi.listFollowing(db, 'alice')).toEqual([]);
	});

	test('only accepts reports for accessible content by the specified author and deduplicates retries', () => {
		const input = { targetId: 'carol', postId: post('carol'), reason: 'Other' };
		expect(() =>
			nagi.reportContent(db, 'alice', { ...input, postId: post('bob'), targetId: 'bob' })
		).toThrow();
		expect(() => nagi.reportContent(db, 'alice', { ...input, targetId: 'bob' })).toThrow();
		expect(nagi.reportContent(db, 'alice', input)).toBeTruthy();
		expect(nagi.reportContent(db, 'alice', input)).toBeNull();
		expect(db.select().from(schema.reports).all()).toHaveLength(1);
	});
});

describe('follows', () => {
	test('following a private user creates a pending request', () => {
		nagi.followUser(db, 'alice', 'bob');
		expect(nagi.getProfile(db, 'alice', 'bob')?.follow).toEqual({ accepted: false });
		expect(nagi.getOutgoingFollows(db, 'alice').pendingFollowingIds).toEqual(['bob']);
	});

	test('following a public user is accepted immediately', () => {
		nagi.followUser(db, 'alice', 'carol');
		expect(nagi.getProfile(db, 'alice', 'carol')?.follow).toEqual({ accepted: true });
	});

	test('cannot follow yourself', () => {
		expect(() => nagi.followUser(db, 'alice', 'alice')).toThrow(nagi.UserError);
	});

	test('only the target can accept or decline a request', () => {
		nagi.followUser(db, 'alice', 'bob');
		const [request] = nagi.getActivity(db, 'bob').pendingRequests;

		nagi.acceptFollowRequest(db, 'alice', request.id);
		expect(nagi.getProfile(db, 'alice', 'bob')?.follow?.accepted).toBe(false);
		nagi.declineFollowRequest(db, 'alice', request.id);
		expect(nagi.getProfile(db, 'alice', 'bob')?.follow).not.toBeNull();

		nagi.acceptFollowRequest(db, 'bob', request.id);
		expect(nagi.getProfile(db, 'alice', 'bob')?.follow?.accepted).toBe(true);
	});

	test('declining deletes the request; unfollow removes the follow', () => {
		nagi.followUser(db, 'alice', 'bob');
		const [request] = nagi.getActivity(db, 'bob').pendingRequests;
		nagi.declineFollowRequest(db, 'bob', request.id);
		expect(nagi.getProfile(db, 'alice', 'bob')?.follow).toBeNull();

		nagi.followUser(db, 'alice', 'carol');
		nagi.unfollowUser(db, 'alice', 'carol');
		expect(nagi.listFollowing(db, 'alice')).toEqual([]);
	});

	test('followers and following lists only include accepted follows', () => {
		nagi.followUser(db, 'alice', 'bob');
		nagi.followUser(db, 'carol', 'alice');
		expect(nagi.listFollowing(db, 'alice')).toEqual([]);
		expect(nagi.listFollowers(db, 'alice').followers.map((u) => u.id)).toEqual([]);

		const [request] = nagi.getActivity(db, 'alice').pendingRequests;
		nagi.acceptFollowRequest(db, 'alice', request.id);
		const { followers, pendingFollowingIds } = nagi.listFollowers(db, 'alice');
		expect(followers.map((u) => u.id)).toEqual(['carol']);
		expect(pendingFollowingIds).toEqual(['bob']);
	});
});

describe('post visibility', () => {
	test('feed contains own posts and accepted follows only', () => {
		post('alice', 'a');
		post('bob', 'b');
		post('carol', 'c');
		nagi.followUser(db, 'alice', 'bob'); // pending
		nagi.followUser(db, 'alice', 'carol'); // public → accepted
		expect(
			nagi
				.listFeed(db, 'alice')
				.map((p) => p.caption)
				.sort()
		).toEqual(['a', 'c']);
	});

	test('private posts are hidden until the follow is accepted', () => {
		const id = post('bob');
		expect(nagi.getPost(db, 'alice', id)).toBeNull();
		expect(nagi.getProfile(db, 'alice', 'bob')).toMatchObject({ canViewPosts: false, posts: [] });

		nagi.followUser(db, 'alice', 'bob');
		const [request] = nagi.getActivity(db, 'bob').pendingRequests;
		nagi.acceptFollowRequest(db, 'bob', request.id);

		expect(nagi.getPost(db, 'alice', id)?.user.username).toBe('bob');
		expect(nagi.getProfile(db, 'alice', 'bob')).toMatchObject({ canViewPosts: true, postCount: 1 });
	});

	test('public posts are visible to anyone signed in', () => {
		const id = post('carol');
		expect(nagi.getPost(db, 'alice', id)).not.toBeNull();
	});

	test('only the owner can delete a post', () => {
		const id = post('alice');
		expect(nagi.deletePost(db, 'bob', id)).toBeNull();
		expect(nagi.deletePost(db, 'alice', id)).toEqual(['k']);
		expect(nagi.getPost(db, 'alice', id)).toBeNull();
	});
});

describe('likes', () => {
	test('liking is idempotent and reflected on posts', () => {
		const id = post('carol');
		nagi.setLike(db, 'alice', id, true);
		nagi.setLike(db, 'alice', id, true);
		expect(nagi.getPost(db, 'alice', id)?.liked).toBe(true);
		expect(nagi.getPost(db, 'bob', id)?.liked).toBe(false);
		expect(nagi.getActivity(db, 'carol').recentLikes).toHaveLength(1);

		nagi.setLike(db, 'alice', id, false);
		expect(nagi.getPost(db, 'alice', id)?.liked).toBe(false);
	});

	test("cannot like a post you can't see", () => {
		const id = post('bob');
		expect(() => nagi.setLike(db, 'alice', id, true)).toThrow(nagi.UserError);
	});
});

describe('activity badge', () => {
	test('counts pending requests, unread follows and unread likes', () => {
		const id = post('carol');
		nagi.setLike(db, 'alice', id, true);
		nagi.followUser(db, 'alice', 'carol');
		nagi.followUser(db, 'bob', 'carol');
		expect(nagi.getBadgeCount(db, 'carol')).toBe(3);

		const activity = nagi.getActivity(db, 'carol');
		nagi.markActivityRead(db, 'carol', {
			likeIds: activity.recentLikes.map((l) => l.id),
			followIds: activity.recentFollows.map((f) => f.id)
		});
		expect(nagi.getBadgeCount(db, 'carol')).toBe(0);
	});

	test('pending requests count until handled; accepting marks them read', () => {
		nagi.followUser(db, 'alice', 'bob');
		expect(nagi.getBadgeCount(db, 'bob')).toBe(1);
		const [request] = nagi.getActivity(db, 'bob').pendingRequests;
		nagi.markActivityRead(db, 'bob', { likeIds: [], followIds: [request.id] });
		expect(nagi.getBadgeCount(db, 'bob')).toBe(1);
		nagi.acceptFollowRequest(db, 'bob', request.id);
		expect(nagi.getBadgeCount(db, 'bob')).toBe(0);
	});

	test("users cannot mark others' activity as read", () => {
		const id = post('carol');
		nagi.setLike(db, 'alice', id, true);
		const [like] = nagi.getActivity(db, 'carol').recentLikes;
		nagi.markActivityRead(db, 'alice', { likeIds: [like.id], followIds: [] });
		expect(nagi.getBadgeCount(db, 'carol')).toBe(1);
	});
});

describe('search', () => {
	test('matches username or name case-insensitively', () => {
		expect(nagi.searchUsers(db, 'ALI').map((u) => u.id)).toEqual(['alice']);
		expect(nagi.searchUsers(db, 'o').map((u) => u.id)).toEqual(['bob', 'carol']);
		expect(nagi.searchUsers(db, '  ')).toEqual([]);
	});

	test('treats LIKE wildcards literally', () => {
		expect(nagi.searchUsers(db, '%')).toEqual([]);
		expect(nagi.searchUsers(db, '_')).toEqual([]);
	});
});

describe('parseText', () => {
	test('trims and enforces max length', () => {
		expect(nagi.parseText('  hi ', 5, 'Bio')).toBe('hi');
		expect(nagi.parseText(undefined, 5, 'Bio')).toBe('');
		expect(() => nagi.parseText('toolong', 3, 'Bio')).toThrow('Bio must be at most 3 characters');
		expect(() => nagi.parseText(3, 3, 'Bio')).toThrow(nagi.UserError);
	});
});

describe('sharing', () => {
	test('a share link exposes a private post to anyone holding it', () => {
		const id = post('bob', 'hi');
		expect(nagi.getPost(db, 'alice', id)).toBeNull();
		const token = nagi.enableSharing(db, 'bob', id);
		expect(token).toMatch(/^[A-Za-z0-9]{16}$/);
		expect(nagi.getSharedPost(db, token)).toMatchObject({ id, caption: 'hi', shareToken: null });
	});

	test('enabling twice reuses the token; disabling revokes it', () => {
		const id = post('bob');
		const token = nagi.enableSharing(db, 'bob', id);
		expect(nagi.enableSharing(db, 'bob', id)).toBe(token);
		nagi.disableSharing(db, 'bob', id);
		expect(nagi.getSharedPost(db, token)).toBeNull();
		expect(nagi.enableSharing(db, 'bob', id)).not.toBe(token);
	});

	test('only the owner can share, unshare or see the token', () => {
		const id = post('carol');
		expect(() => nagi.enableSharing(db, 'alice', id)).toThrow(nagi.UserError);
		const token = nagi.enableSharing(db, 'carol', id);
		nagi.disableSharing(db, 'alice', id);
		expect(nagi.getSharedPost(db, token)).not.toBeNull();
		expect(nagi.getPost(db, 'carol', id)?.shareToken).toBe(token);
		expect(nagi.getPost(db, 'alice', id)?.shareToken).toBeNull();
	});
});

describe('new post emails', () => {
	const verify = (...ids: string[]) =>
		ids.forEach((id) =>
			db.update(schema.user).set({ emailVerified: true }).where(eq(schema.user.id, id)).run()
		);

	test("go to verified, accepted followers who haven't opted out", () => {
		verify('alice', 'bob', 'carol');
		nagi.followUser(db, 'alice', 'carol');
		nagi.followUser(db, 'bob', 'carol');
		expect(nagi.listNewPostRecipients(db, 'carol').sort()).toEqual([
			'alice@example.com',
			'bob@example.com'
		]);

		nagi.setEmailNewPosts(db, 'bob', false);
		expect(nagi.getMyProfile(db, 'bob').emailNewPosts).toBe(false);
		expect(nagi.listNewPostRecipients(db, 'carol')).toEqual(['alice@example.com']);
	});

	test('skip pending requests and unverified emails', () => {
		verify('alice');
		nagi.followUser(db, 'alice', 'bob');
		nagi.followUser(db, 'bob', 'carol');
		expect(nagi.listNewPostRecipients(db, 'bob')).toEqual([]);
		expect(nagi.listNewPostRecipients(db, 'carol')).toEqual([]);
	});
});
