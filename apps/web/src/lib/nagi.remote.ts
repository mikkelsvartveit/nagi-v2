import { error, redirect } from '@sveltejs/kit';
import { command, getRequestEvent, query, requested } from '$app/server';
import { z } from 'zod';

import { getDb } from '#lib/server/db/index.ts';
import { isEmailEnabled } from '#lib/server/email.ts';
import { deleteMedia } from '#lib/server/media.ts';
import * as nagi from '#lib/server/nagi.ts';
import { LIMITS, UserError, parseText } from '#lib/server/nagi.ts';

function getSessionUserId() {
	return getRequestEvent().locals.user?.id ?? null;
}

function requireQueryUserId() {
	const id = getSessionUserId();
	if (!id) redirect(303, '/login');
	return id;
}

function requireCommandUserId() {
	const id = getSessionUserId();
	if (!id) error(401, 'You must be signed in');
	return id;
}

function runDomain<T>(fn: () => T, status: 400 | 404 = 400): T {
	try {
		return fn();
	} catch (err) {
		if (err instanceof UserError) error(status, err.message);
		throw err;
	}
}

export const getEmailEnabled = query(() => isEmailEnabled());

export const ensureEmailEnabled = query(() => {
	if (!isEmailEnabled()) redirect(303, '/login');
	return true;
});

export const ensureGuest = query(() => {
	if (getSessionUserId()) redirect(303, '/home');
	return true;
});

export const requireViewer = query(() => {
	const id = requireQueryUserId();
	const db = getDb();
	const user = nagi.getUser(db, id);
	if (!user) redirect(303, '/login');
	return {
		...user,
		badgeCount: nagi.getBadgeCount(db, id),
		emailEnabled: isEmailEnabled()
	};
});

export const getFeed = query(() => nagi.listFeed(getDb(), requireQueryUserId()));

export const getPost = query(z.string().min(1).max(64), (id) =>
	nagi.getPost(getDb(), requireQueryUserId(), id)
);

export const getProfile = query(z.string().min(1).max(64), (username) =>
	nagi.getProfile(getDb(), requireQueryUserId(), username)
);

export const getMyProfile = query(() => ({
	...nagi.getMyProfile(getDb(), requireQueryUserId()),
	emailEnabled: isEmailEnabled()
}));

export const getFollowers = query(() => nagi.listFollowers(getDb(), requireQueryUserId()));

export const getFollowing = query(() => nagi.listFollowing(getDb(), requireQueryUserId()));

export const getActivity = query(() => nagi.getActivity(getDb(), requireQueryUserId()));

export const searchUsers = query(z.string().max(LIMITS.search), (q) => {
	requireQueryUserId();
	return nagi.searchUsers(getDb(), q);
});

export const setLike = command(
	z.object({ postId: z.string().min(1).max(64), liked: z.boolean() }),
	({ postId, liked }) => {
		const userId = requireCommandUserId();
		runDomain(() => nagi.setLike(getDb(), userId, postId, liked), 404);
		return { liked };
	}
);

export const deletePost = command(z.string().min(1).max(64), async (postId) => {
	const userId = requireCommandUserId();
	const keys = nagi.deletePost(getDb(), userId, postId);
	if (!keys) error(404, 'Post not found');
	await deleteMedia(keys);
	void getFeed().refresh();
	void getMyProfile().refresh();
	await requested(getProfile, 1).refreshAll();
});

export const enableSharing = command(z.string().min(1).max(64), (postId) => {
	const userId = requireCommandUserId();
	return runDomain(() => nagi.enableSharing(getDb(), userId, postId), 404);
});

export const disableSharing = command(z.string().min(1).max(64), async (postId) => {
	const userId = requireCommandUserId();
	nagi.disableSharing(getDb(), userId, postId);
	void getFeed().refresh();
	void getMyProfile().refresh();
	await requested(getPost, 1).refreshAll();
	await requested(getProfile, 1).refreshAll();
});

export const followUser = command(z.string().min(1).max(64), async (userId) => {
	const viewerId = requireCommandUserId();
	runDomain(() => nagi.followUser(getDb(), viewerId, userId));
	void getFeed().refresh();
	void getMyProfile().refresh();
	void getFollowers().refresh();
	void getFollowing().refresh();
	void getActivity().refresh();
	await requested(getProfile, 1).refreshAll();
});

export const unfollowUser = command(z.string().min(1).max(64), async (userId) => {
	const viewerId = requireCommandUserId();
	nagi.unfollowUser(getDb(), viewerId, userId);
	void getFeed().refresh();
	void getMyProfile().refresh();
	void getFollowers().refresh();
	void getFollowing().refresh();
	void getActivity().refresh();
	await requested(getProfile, 1).refreshAll();
});

export const acceptFollowRequest = command(z.string().min(1).max(64), (followId) => {
	const userId = requireCommandUserId();
	nagi.acceptFollowRequest(getDb(), userId, followId);
	void getActivity().refresh();
	void requireViewer().refresh();
	void getFollowers().refresh();
	void getMyProfile().refresh();
});

export const declineFollowRequest = command(z.string().min(1).max(64), (followId) => {
	const userId = requireCommandUserId();
	nagi.declineFollowRequest(getDb(), userId, followId);
	void getActivity().refresh();
	void requireViewer().refresh();
});

export const markActivityRead = command(
	z.object({
		likeIds: z.array(z.string().min(1).max(64)).max(500),
		followIds: z.array(z.string().min(1).max(64)).max(500)
	}),
	(ids) => {
		const userId = requireCommandUserId();
		nagi.markActivityRead(getDb(), userId, ids);
		void requireViewer().refresh();
	}
);

export const updateProfile = command(
	z.object({
		name: z.string().max(LIMITS.name).optional(),
		bio: z.string().max(LIMITS.bio).optional(),
		isPublic: z.boolean().optional(),
		emailNewPosts: z.boolean().optional()
	}),
	(input) => {
		const userId = requireCommandUserId();
		const db = getDb();
		runDomain(() => {
			const patch: { name?: string; bio?: string } = {};
			if (input.name !== undefined) patch.name = parseText(input.name, LIMITS.name, 'Name');
			if (input.bio !== undefined) patch.bio = parseText(input.bio, LIMITS.bio, 'Bio');
			if (Object.keys(patch).length > 0) nagi.updateProfile(db, userId, patch);
			if (input.isPublic !== undefined) nagi.setPublic(db, userId, input.isPublic);
			if (input.emailNewPosts !== undefined) nagi.setEmailNewPosts(db, userId, input.emailNewPosts);
		});
		void getMyProfile().refresh();
		void requireViewer().refresh();
	}
);
