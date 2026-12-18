import { error, redirect } from '@sveltejs/kit';
import { command, getRequestEvent, query, requested } from '$app/server';
import { z } from 'zod';

import { api } from '../api/index.ts';
import { isEmailEnabled } from '#lib/server/email.ts';
import type {
	ActivityFollowItem,
	ActivityLikeItem,
	FollowState,
	PostView,
	UserSummary
} from '#lib/types.ts';

type SerializedPost = Omit<PostView, 'createdAt'> & { createdAt: string };
type SerializedActivityFollow = Omit<ActivityFollowItem, 'createdAt'> & { createdAt: string };
type SerializedActivityLike = Omit<ActivityLikeItem, 'createdAt'> & { createdAt: string };

function deserializePost(post: SerializedPost): PostView {
	return { ...post, createdAt: new Date(post.createdAt) };
}

function forwardAuthHeaders(extra?: Record<string, string>) {
	const { request } = getRequestEvent();
	const headers = new Headers(extra);
	const cookie = request.headers.get('cookie');
	if (cookie) headers.set('cookie', cookie);
	const authorization = request.headers.get('authorization');
	if (authorization) headers.set('authorization', authorization);
	return headers;
}

async function callApi(
	path: string,
	init?: { method?: string; body?: unknown }
): Promise<Response> {
	const headers = forwardAuthHeaders(
		init?.body !== undefined ? { 'content-type': 'application/json' } : undefined
	);
	const req = new Request(`http://nagi.local${path}`, {
		method: init?.method ?? 'GET',
		headers,
		body: init?.body !== undefined ? JSON.stringify(init.body) : undefined
	});
	return api.fetch(req);
}

async function parseErrorMessage(res: Response, fallback: string) {
	const data = (await res.json().catch(() => null)) as { error?: string } | null;
	return data?.error ?? fallback;
}

export const getEmailEnabled = query(() => isEmailEnabled());

export const ensureEmailEnabled = query(() => {
	if (!isEmailEnabled()) redirect(303, '/login');
	return true;
});

export const ensureGuest = query(async () => {
	const res = await callApi('/api/v1/me');
	if (res.ok) redirect(303, '/home');
	return true;
});

export type Viewer = UserSummary & { badgeCount: number; emailEnabled: boolean };

export const getViewer = query(async (): Promise<Viewer | null> => {
	const res = await callApi('/api/v1/me');
	if (res.status === 401) return null;
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to load session'));
	const data = (await res.json()) as {
		user: UserSummary;
		badgeCount: number;
		emailEnabled: boolean;
	};
	return { ...data.user, badgeCount: data.badgeCount, emailEnabled: data.emailEnabled };
});

export const requireViewer = query(async (): Promise<Viewer> => {
	const viewer = await getViewer();
	if (!viewer) redirect(303, '/login');
	return viewer;
});

export const getFeed = query(async (): Promise<PostView[]> => {
	const res = await callApi('/api/v1/feed');
	if (res.status === 401) redirect(303, '/login');
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to load feed'));
	const data = (await res.json()) as { posts: SerializedPost[] };
	return data.posts.map(deserializePost);
});

export const getPost = query(z.string().min(1).max(64), async (id): Promise<PostView | null> => {
	const res = await callApi(`/api/v1/posts/${encodeURIComponent(id)}`);
	if (res.status === 401) redirect(303, '/login');
	if (res.status === 404) return null;
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to load post'));
	return deserializePost((await res.json()) as SerializedPost);
});

export type UserProfileData = {
	profileUser: UserSummary;
	isOwnProfile: boolean;
	follow: FollowState | null;
	canViewPosts: boolean;
	postCount: number;
	posts: PostView[];
};

export const getProfile = query(
	z.string().min(1).max(64),
	async (username): Promise<UserProfileData | null> => {
		const res = await callApi(`/api/v1/users/${encodeURIComponent(username)}`);
		if (res.status === 401) redirect(303, '/login');
		if (res.status === 404) return null;
		if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to load profile'));
		const data = (await res.json()) as Omit<UserProfileData, 'posts'> & {
			posts: SerializedPost[];
		};
		return { ...data, posts: data.posts.map(deserializePost) };
	}
);

export type MyProfileData = {
	user: UserSummary;
	emailNewPosts: boolean;
	emailEnabled: boolean;
	postCount: number;
	followersCount: number;
	followingCount: number;
	posts: PostView[];
};

export const getMyProfile = query(async (): Promise<MyProfileData> => {
	const res = await callApi('/api/v1/profile');
	if (res.status === 401) redirect(303, '/login');
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to load profile'));
	const data = (await res.json()) as Omit<MyProfileData, 'posts'> & { posts: SerializedPost[] };
	return { ...data, posts: data.posts.map(deserializePost) };
});

export type FollowersData = {
	followers: UserSummary[];
	followingIds: string[];
	pendingFollowingIds: string[];
};

export const getFollowers = query(async (): Promise<FollowersData> => {
	const res = await callApi('/api/v1/profile/followers');
	if (res.status === 401) redirect(303, '/login');
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to load followers'));
	return (await res.json()) as FollowersData;
});

export const getFollowing = query(async (): Promise<UserSummary[]> => {
	const res = await callApi('/api/v1/profile/following');
	if (res.status === 401) redirect(303, '/login');
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to load following'));
	const data = (await res.json()) as { following: UserSummary[] };
	return data.following;
});

export type ActivityData = {
	pendingRequests: ActivityFollowItem[];
	recentFollows: ActivityFollowItem[];
	recentLikes: ActivityLikeItem[];
	followingIds: string[];
	pendingFollowingIds: string[];
};

export const getActivity = query(async (): Promise<ActivityData> => {
	const res = await callApi('/api/v1/activity');
	if (res.status === 401) redirect(303, '/login');
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to load activity'));
	const data = (await res.json()) as {
		pendingRequests: SerializedActivityFollow[];
		recentFollows: SerializedActivityFollow[];
		recentLikes: SerializedActivityLike[];
		followingIds: string[];
		pendingFollowingIds: string[];
	};
	return {
		pendingRequests: data.pendingRequests.map((r) => ({ ...r, createdAt: new Date(r.createdAt) })),
		recentFollows: data.recentFollows.map((f) => ({ ...f, createdAt: new Date(f.createdAt) })),
		recentLikes: data.recentLikes.map((l) => ({ ...l, createdAt: new Date(l.createdAt) })),
		followingIds: data.followingIds,
		pendingFollowingIds: data.pendingFollowingIds
	};
});

export const searchUsers = query(z.string().max(50), async (q): Promise<UserSummary[]> => {
	const trimmed = q.trim();
	if (!trimmed) return [];
	const res = await callApi(`/api/v1/users/search?q=${encodeURIComponent(trimmed)}`);
	if (res.status === 401) redirect(303, '/login');
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Search failed'));
	const data = (await res.json()) as { users: UserSummary[] };
	return data.users;
});

export const setLike = command(
	z.object({ postId: z.string().min(1).max(64), liked: z.boolean() }),
	async ({ postId, liked }) => {
		const res = await callApi(`/api/v1/posts/${encodeURIComponent(postId)}/like`, {
			method: 'PUT',
			body: { liked }
		});
		if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to update like'));
		return (await res.json()) as { liked: boolean };
	}
);

export const deletePost = command(z.string().min(1).max(64), async (postId) => {
	const res = await callApi(`/api/v1/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' });
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to delete post'));
	void getFeed().refresh();
	void getMyProfile().refresh();
	await requested(getProfile, 1).refreshAll();
});

export const enableSharing = command(z.string().min(1).max(64), async (postId) => {
	const res = await callApi(`/api/v1/posts/${encodeURIComponent(postId)}/share`, {
		method: 'POST'
	});
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to enable sharing'));
	const data = (await res.json()) as { shareToken: string; shareUrl: string };
	return data.shareToken;
});

export const disableSharing = command(z.string().min(1).max(64), async (postId) => {
	const res = await callApi(`/api/v1/posts/${encodeURIComponent(postId)}/share`, {
		method: 'DELETE'
	});
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to disable sharing'));
	void getFeed().refresh();
	void getMyProfile().refresh();
	await requested(getPost, 1).refreshAll();
	await requested(getProfile, 1).refreshAll();
});

export const followUser = command(z.string().min(1).max(64), async (userId) => {
	const res = await callApi(`/api/v1/users/${encodeURIComponent(userId)}/follow`, {
		method: 'POST'
	});
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to follow user'));
	void getFeed().refresh();
	void getMyProfile().refresh();
	void getFollowers().refresh();
	void getFollowing().refresh();
	void getActivity().refresh();
	await requested(getProfile, 1).refreshAll();
});

export const unfollowUser = command(z.string().min(1).max(64), async (userId) => {
	const res = await callApi(`/api/v1/users/${encodeURIComponent(userId)}/follow`, {
		method: 'DELETE'
	});
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to unfollow user'));
	void getFeed().refresh();
	void getMyProfile().refresh();
	void getFollowers().refresh();
	void getFollowing().refresh();
	void getActivity().refresh();
	await requested(getProfile, 1).refreshAll();
});

export const acceptFollowRequest = command(z.string().min(1).max(64), async (followId) => {
	const res = await callApi(`/api/v1/follow-requests/${encodeURIComponent(followId)}/accept`, {
		method: 'POST'
	});
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to accept request'));
	void getActivity().refresh();
	void requireViewer().refresh();
	void getFollowers().refresh();
	void getMyProfile().refresh();
});

export const declineFollowRequest = command(z.string().min(1).max(64), async (followId) => {
	const res = await callApi(`/api/v1/follow-requests/${encodeURIComponent(followId)}/decline`, {
		method: 'POST'
	});
	if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to decline request'));
	void getActivity().refresh();
	void requireViewer().refresh();
});

export const markActivityRead = command(
	z.object({
		likeIds: z.array(z.string().min(1).max(64)).max(500),
		followIds: z.array(z.string().min(1).max(64)).max(500)
	}),
	async (ids) => {
		const res = await callApi('/api/v1/activity/read', { method: 'POST', body: ids });
		if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to mark activity read'));
		void requireViewer().refresh();
	}
);

export const updateProfile = command(
	z.object({
		name: z.string().max(50).optional(),
		bio: z.string().max(300).optional(),
		isPublic: z.boolean().optional(),
		emailNewPosts: z.boolean().optional()
	}),
	async (patch) => {
		const res = await callApi('/api/v1/profile', { method: 'PATCH', body: patch });
		if (!res.ok) error(res.status, await parseErrorMessage(res, 'Failed to update profile'));
		void getMyProfile().refresh();
		void requireViewer().refresh();
		return (await res.json()) as { user: UserSummary; emailNewPosts: boolean };
	}
);
