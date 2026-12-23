import { OpenAPIHono, createRoute } from '@hono/zod-openapi';

import type { DB } from '#lib/server/db/index.ts';
import * as nagi from '#lib/server/nagi.ts';
import { LIMITS, UserError, parseText } from '#lib/server/nagi.ts';
import type { PostView, UserSummary } from '#lib/types.ts';
import {
	ActivityResponseSchema,
	AuthSessionResponseSchema,
	BlockRequestSchema,
	BlockedUsersSchema,
	ReportRequestSchema,
	DeleteAccountRequestSchema,
	ErrorResponseSchema,
	FeedResponseSchema,
	FollowIdParamSchema,
	FollowStateSchema,
	FollowersResponseSchema,
	FollowingResponseSchema,
	IdParamSchema,
	MarkActivityReadRequestSchema,
	MyProfileResponseSchema,
	OkResponseSchema,
	PostViewSchema,
	SearchQuerySchema,
	SearchUsersResponseSchema,
	SetLikeRequestSchema,
	SetLikeResponseSchema,
	SharePostResponseSchema,
	SignInRequestSchema,
	SignUpRequestSchema,
	UpdateProfileRequestSchema,
	UpdateProfileResponseSchema,
	UserIdParamSchema,
	UserProfileResponseSchema,
	UsernameParamSchema,
	ViewerResponseSchema
} from './schemas.ts';

export type AuthResult =
	| { ok: true; token: string | null; requiresVerification: boolean; userId: string }
	| { ok: false; message: string; code?: string };

export type ApiAuth = {
	getSessionUserId: (headers: Headers) => Promise<string | null>;
	signInEmail: (email: string, password: string) => Promise<AuthResult>;
	signUpEmail: (input: {
		username: string;
		name: string;
		email: string;
		password: string;
	}) => Promise<AuthResult>;
	signOut: (headers: Headers) => Promise<void>;
};

export type ApiDeps = {
	getDb: () => DB;
	getAuth: () => ApiAuth;
	emailEnabled?: boolean | (() => boolean);
	deleteMedia?: (keys: string[]) => Promise<void>;
	notifyReport?: (id: string) => Promise<void>;
	baseUrl?: (requestUrl: string) => string;
};

type Env = {
	Variables: {
		userId: string;
	};
};

function serializePost(post: PostView) {
	return {
		id: post.id,
		images: post.images,
		caption: post.caption,
		location: post.location,
		createdAt: post.createdAt.toISOString(),
		user: post.user,
		liked: post.liked,
		shareToken: post.shareToken
	};
}

const errResponses = {
	400: {
		description: 'Invalid request',
		content: { 'application/json': { schema: ErrorResponseSchema } }
	},
	401: {
		description: 'Unauthorized',
		content: { 'application/json': { schema: ErrorResponseSchema } }
	},
	404: {
		description: 'Not found',
		content: { 'application/json': { schema: ErrorResponseSchema } }
	}
} as const;

const authSecurity = [{ bearerAuth: [] }];

export function createApiApp(deps: ApiDeps) {
	const app = new OpenAPIHono<Env>({
		defaultHook: (result, c) => {
			if (!result.success) {
				const message = result.error.issues[0]?.message ?? 'Invalid request';
				return c.json({ error: message }, 400);
			}
		}
	}).basePath('/api/v1');

	app.openAPIRegistry.registerComponent('securitySchemes', 'bearerAuth', {
		type: 'http',
		scheme: 'bearer'
	});

	const requireAuth = (headers: Headers) => deps.getAuth().getSessionUserId(headers);
	const resolveEmailEnabled = () =>
		typeof deps.emailEnabled === 'function' ? deps.emailEnabled() : (deps.emailEnabled ?? false);

	// ---- Auth ----

	const signInRoute = createRoute({
		method: 'post',
		path: '/auth/sign-in',
		operationId: 'signIn',
		tags: ['auth'],
		request: {
			body: {
				required: true,
				content: { 'application/json': { schema: SignInRequestSchema } }
			}
		},
		responses: {
			200: {
				description: 'Signed in',
				content: { 'application/json': { schema: AuthSessionResponseSchema } }
			},
			400: errResponses[400],
			401: errResponses[401]
		}
	});

	app.openapi(signInRoute, async (c) => {
		const body = c.req.valid('json');
		const result = await deps.getAuth().signInEmail(body.email, body.password);
		if (!result.ok) {
			return c.json({ error: result.message, code: result.code }, 401);
		}
		const user = nagi.getUser(deps.getDb(), result.userId);
		if (!user) {
			return c.json({ error: 'User not found' }, 401);
		}
		return c.json(
			{
				token: result.token,
				requiresVerification: result.requiresVerification,
				user
			},
			200
		);
	});

	const signUpRoute = createRoute({
		method: 'post',
		path: '/auth/sign-up',
		operationId: 'signUp',
		tags: ['auth'],
		request: {
			body: {
				required: true,
				content: { 'application/json': { schema: SignUpRequestSchema } }
			}
		},
		responses: {
			201: {
				description: 'Account created',
				content: { 'application/json': { schema: AuthSessionResponseSchema } }
			},
			400: errResponses[400]
		}
	});

	app.openapi(signUpRoute, async (c) => {
		const body = c.req.valid('json');
		const result = await deps.getAuth().signUpEmail({
			username: body.username,
			name: body.name.trim(),
			email: body.email,
			password: body.password
		});
		if (!result.ok) {
			return c.json({ error: result.message, code: result.code }, 400);
		}
		const user = nagi.getUser(deps.getDb(), result.userId);
		if (!user) {
			return c.json({ error: 'Account created, please sign in' }, 400);
		}
		return c.json(
			{
				token: result.token,
				requiresVerification: result.requiresVerification,
				user
			},
			201
		);
	});

	const signOutRoute = createRoute({
		method: 'post',
		path: '/auth/sign-out',
		operationId: 'signOut',
		tags: ['auth'],
		security: authSecurity,
		responses: {
			200: {
				description: 'Signed out',
				content: { 'application/json': { schema: OkResponseSchema } }
			}
		}
	});

	app.openapi(signOutRoute, async (c) => {
		await deps.getAuth().signOut(c.req.raw.headers);
		return c.json({ ok: true }, 200);
	});

	const getViewerRoute = createRoute({
		method: 'get',
		path: '/me',
		operationId: 'getViewer',
		tags: ['auth'],
		security: authSecurity,
		responses: {
			200: {
				description: 'Current signed-in user',
				content: { 'application/json': { schema: ViewerResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(getViewerRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const db = deps.getDb();
		const user = nagi.getUser(db, userId);
		if (!user) return c.json({ error: 'You must be signed in' }, 401);
		return c.json(
			{
				user,
				badgeCount: nagi.getBadgeCount(db, userId),
				emailEnabled: resolveEmailEnabled()
			},
			200
		);
	});

	// ---- Feed & Posts ----

	const listFeedRoute = createRoute({
		method: 'get',
		path: '/feed',
		operationId: 'listFeed',
		tags: ['posts'],
		security: authSecurity,
		responses: {
			200: {
				description: 'Home feed posts',
				content: { 'application/json': { schema: FeedResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(listFeedRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const posts = nagi.listFeed(deps.getDb(), userId).map(serializePost);
		return c.json({ posts }, 200);
	});

	const getPostRoute = createRoute({
		method: 'get',
		path: '/posts/{id}',
		operationId: 'getPost',
		tags: ['posts'],
		security: authSecurity,
		request: { params: IdParamSchema },
		responses: {
			200: {
				description: 'Single post',
				content: { 'application/json': { schema: PostViewSchema } }
			},
			401: errResponses[401],
			404: errResponses[404]
		}
	});

	app.openapi(getPostRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const { id } = c.req.valid('param');
		const post = nagi.getPost(deps.getDb(), userId, id);
		if (!post) return c.json({ error: 'Post not found' }, 404);
		return c.json(serializePost(post), 200);
	});

	const deletePostRoute = createRoute({
		method: 'delete',
		path: '/posts/{id}',
		operationId: 'deletePost',
		tags: ['posts'],
		security: authSecurity,
		request: { params: IdParamSchema },
		responses: {
			200: {
				description: 'Post deleted',
				content: { 'application/json': { schema: OkResponseSchema } }
			},
			401: errResponses[401],
			404: errResponses[404]
		}
	});

	app.openapi(deletePostRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const { id } = c.req.valid('param');
		const keys = nagi.deletePost(deps.getDb(), userId, id);
		if (!keys) return c.json({ error: 'Post not found' }, 404);
		if (deps.deleteMedia) {
			await deps.deleteMedia(keys);
		}
		return c.json({ ok: true }, 200);
	});

	const setPostLikeRoute = createRoute({
		method: 'put',
		path: '/posts/{id}/like',
		operationId: 'setPostLike',
		tags: ['posts'],
		security: authSecurity,
		request: {
			params: IdParamSchema,
			body: {
				required: true,
				content: { 'application/json': { schema: SetLikeRequestSchema } }
			}
		},
		responses: {
			200: {
				description: 'Updated like status',
				content: { 'application/json': { schema: SetLikeResponseSchema } }
			},
			401: errResponses[401],
			404: errResponses[404]
		}
	});

	app.openapi(setPostLikeRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const { id } = c.req.valid('param');
		const { liked } = c.req.valid('json');
		try {
			nagi.setLike(deps.getDb(), userId, id, liked);
			return c.json({ liked }, 200);
		} catch (error) {
			if (error instanceof UserError) return c.json({ error: error.message }, 404);
			throw error;
		}
	});

	const enablePostSharingRoute = createRoute({
		method: 'post',
		path: '/posts/{id}/share',
		operationId: 'enablePostSharing',
		tags: ['posts'],
		security: authSecurity,
		request: { params: IdParamSchema },
		responses: {
			200: {
				description: 'Share link enabled',
				content: { 'application/json': { schema: SharePostResponseSchema } }
			},
			401: errResponses[401],
			404: errResponses[404]
		}
	});

	app.openapi(enablePostSharingRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const { id } = c.req.valid('param');
		try {
			const shareToken = nagi.enableSharing(deps.getDb(), userId, id);
			const origin = deps.baseUrl ? deps.baseUrl(c.req.url) : new URL(c.req.url).origin;
			return c.json({ shareToken, shareUrl: `${origin.replace(/\/$/, '')}/s/${shareToken}` }, 200);
		} catch (error) {
			if (error instanceof UserError) return c.json({ error: error.message }, 404);
			throw error;
		}
	});

	const disablePostSharingRoute = createRoute({
		method: 'delete',
		path: '/posts/{id}/share',
		operationId: 'disablePostSharing',
		tags: ['posts'],
		security: authSecurity,
		request: { params: IdParamSchema },
		responses: {
			200: {
				description: 'Share link disabled',
				content: { 'application/json': { schema: OkResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(disablePostSharingRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const { id } = c.req.valid('param');
		nagi.disableSharing(deps.getDb(), userId, id);
		return c.json({ ok: true }, 200);
	});

	// ---- Profile & Settings ----

	const success = {
		description: 'Success',
		content: { 'application/json': { schema: OkResponseSchema } }
	};
	const safety = {
		tags: ['safety'],
		security: authSecurity,
		responses: { 200: success, 400: errResponses[400], 401: errResponses[401] }
	};

	app.openapi(
		createRoute({
			...safety,
			method: 'post',
			path: '/reports',
			operationId: 'reportContent',
			request: {
				body: { required: true, content: { 'application/json': { schema: ReportRequestSchema } } }
			}
		}),
		async (c) => {
			const viewerId = await requireAuth(c.req.raw.headers);
			if (!viewerId) return c.json({ error: 'You must be signed in' }, 401);
			try {
				const id = nagi.reportContent(deps.getDb(), viewerId, c.req.valid('json'));
				if (id)
					void deps.notifyReport?.(id).catch(() => console.error('Report notification failed', id));
				return c.json({ ok: true }, 200);
			} catch (error) {
				if (error instanceof UserError) return c.json({ error: error.message }, 400);
				throw error;
			}
		}
	);

	app.openapi(
		createRoute({
			...safety,
			method: 'put',
			path: '/users/{userId}/block',
			operationId: 'setBlock',
			request: {
				params: UserIdParamSchema,
				body: { required: true, content: { 'application/json': { schema: BlockRequestSchema } } }
			}
		}),
		async (c) => {
			const viewerId = await requireAuth(c.req.raw.headers);
			if (!viewerId) return c.json({ error: 'You must be signed in' }, 401);
			try {
				nagi.setBlock(
					deps.getDb(),
					viewerId,
					c.req.valid('param').userId,
					c.req.valid('json').blocked
				);
				return c.json({ ok: true }, 200);
			} catch (error) {
				if (error instanceof UserError) return c.json({ error: error.message }, 400);
				throw error;
			}
		}
	);

	app.openapi(
		createRoute({
			...safety,
			method: 'get',
			path: '/blocks',
			operationId: 'listBlocked',
			responses: {
				200: {
					description: 'Accounts blocked by the viewer',
					content: { 'application/json': { schema: BlockedUsersSchema } }
				},
				401: errResponses[401]
			}
		}),
		async (c) => {
			const viewerId = await requireAuth(c.req.raw.headers);
			if (!viewerId) return c.json({ error: 'You must be signed in' }, 401);
			return c.json({ users: nagi.listBlocked(deps.getDb(), viewerId) }, 200);
		}
	);

	app.openapi(
		createRoute({
			...safety,
			method: 'post',
			path: '/me/delete',
			operationId: 'deleteAccount',
			request: {
				body: {
					required: true,
					content: { 'application/json': { schema: DeleteAccountRequestSchema } }
				}
			}
		}),
		async (c) => {
			const viewerId = await requireAuth(c.req.raw.headers);
			if (!viewerId) return c.json({ error: 'You must be signed in' }, 401);
			try {
				const keys = await nagi.deleteAccount(deps.getDb(), viewerId, c.req.valid('json').password);
				await deps.deleteMedia?.(keys);
				return c.json({ ok: true }, 200);
			} catch (error) {
				if (error instanceof UserError) return c.json({ error: error.message }, 400);
				throw error;
			}
		}
	);

	const getMyProfileRoute = createRoute({
		method: 'get',
		path: '/profile',
		operationId: 'getMyProfile',
		tags: ['profile'],
		security: authSecurity,
		responses: {
			200: {
				description: 'Viewer profile and posts',
				content: { 'application/json': { schema: MyProfileResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(getMyProfileRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const profile = nagi.getMyProfile(deps.getDb(), userId);
		return c.json(
			{
				user: profile.user,
				emailNewPosts: profile.emailNewPosts,
				emailEnabled: resolveEmailEnabled(),
				postCount: profile.postCount,
				followersCount: profile.followersCount,
				followingCount: profile.followingCount,
				posts: profile.posts.map(serializePost)
			},
			200
		);
	});

	const updateProfileRoute = createRoute({
		method: 'patch',
		path: '/profile',
		operationId: 'updateProfile',
		tags: ['profile'],
		security: authSecurity,
		request: {
			body: {
				required: true,
				content: { 'application/json': { schema: UpdateProfileRequestSchema } }
			}
		},
		responses: {
			200: {
				description: 'Updated profile',
				content: { 'application/json': { schema: UpdateProfileResponseSchema } }
			},
			400: errResponses[400],
			401: errResponses[401]
		}
	});

	app.openapi(updateProfileRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const body = c.req.valid('json');
		const db = deps.getDb();
		try {
			const patch: { name?: string; bio?: string } = {};
			if (body.name !== undefined) patch.name = parseText(body.name, LIMITS.name, 'Name');
			if (body.bio !== undefined) patch.bio = parseText(body.bio, LIMITS.bio, 'Bio');
			if (Object.keys(patch).length > 0) nagi.updateProfile(db, userId, patch);
			if (body.isPublic !== undefined) nagi.setPublic(db, userId, body.isPublic);
			if (body.emailNewPosts !== undefined) nagi.setEmailNewPosts(db, userId, body.emailNewPosts);
		} catch (error) {
			if (error instanceof UserError) return c.json({ error: error.message }, 400);
			throw error;
		}
		const updated = nagi.getMyProfile(db, userId);
		return c.json({ user: updated.user, emailNewPosts: updated.emailNewPosts }, 200);
	});

	const listFollowersRoute = createRoute({
		method: 'get',
		path: '/profile/followers',
		operationId: 'listFollowers',
		tags: ['profile'],
		security: authSecurity,
		responses: {
			200: {
				description: "Viewer's followers",
				content: { 'application/json': { schema: FollowersResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(listFollowersRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		return c.json(nagi.listFollowers(deps.getDb(), userId), 200);
	});

	const listFollowingRoute = createRoute({
		method: 'get',
		path: '/profile/following',
		operationId: 'listFollowing',
		tags: ['profile'],
		security: authSecurity,
		responses: {
			200: {
				description: 'Users viewer follows',
				content: { 'application/json': { schema: FollowingResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(listFollowingRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		return c.json({ following: nagi.listFollowing(deps.getDb(), userId) }, 200);
	});

	// ---- Users & Follows ----

	const searchUsersRoute = createRoute({
		method: 'get',
		path: '/users/search',
		operationId: 'searchUsers',
		tags: ['users'],
		security: authSecurity,
		request: { query: SearchQuerySchema },
		responses: {
			200: {
				description: 'Matching users',
				content: { 'application/json': { schema: SearchUsersResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(searchUsersRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const { q } = c.req.valid('query');
		const users: UserSummary[] = nagi.searchUsers(deps.getDb(), q, userId);
		return c.json({ users }, 200);
	});

	const getUserProfileRoute = createRoute({
		method: 'get',
		path: '/users/{username}',
		operationId: 'getUserProfile',
		tags: ['users'],
		security: authSecurity,
		request: { params: UsernameParamSchema },
		responses: {
			200: {
				description: 'User profile',
				content: { 'application/json': { schema: UserProfileResponseSchema } }
			},
			401: errResponses[401],
			404: errResponses[404]
		}
	});

	app.openapi(getUserProfileRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const { username } = c.req.valid('param');
		const profile = nagi.getProfile(deps.getDb(), userId, username);
		if (!profile) return c.json({ error: 'User not found' }, 404);
		return c.json(
			{
				profileUser: profile.profileUser,
				isOwnProfile: profile.isOwnProfile,
				follow: profile.follow,
				canViewPosts: profile.canViewPosts,
				postCount: profile.postCount,
				posts: profile.posts.map(serializePost)
			},
			200
		);
	});

	const followUserRoute = createRoute({
		method: 'post',
		path: '/users/{userId}/follow',
		operationId: 'followUser',
		tags: ['users'],
		security: authSecurity,
		request: { params: UserIdParamSchema },
		responses: {
			200: {
				description: 'Follow created or requested',
				content: { 'application/json': { schema: FollowStateSchema } }
			},
			400: errResponses[400],
			401: errResponses[401],
			404: errResponses[404]
		}
	});

	app.openapi(followUserRoute, async (c) => {
		const viewerId = await requireAuth(c.req.raw.headers);
		if (!viewerId) return c.json({ error: 'You must be signed in' }, 401);
		const { userId } = c.req.valid('param');
		const db = deps.getDb();
		try {
			const target = nagi.getUser(db, userId);
			if (!target) return c.json({ error: 'User not found' }, 404);
			nagi.followUser(db, viewerId, userId);
			return c.json({ accepted: target.isPublic }, 200);
		} catch (error) {
			if (error instanceof UserError) return c.json({ error: error.message }, 400);
			throw error;
		}
	});

	const unfollowUserRoute = createRoute({
		method: 'delete',
		path: '/users/{userId}/follow',
		operationId: 'unfollowUser',
		tags: ['users'],
		security: authSecurity,
		request: { params: UserIdParamSchema },
		responses: {
			200: {
				description: 'Unfollowed or request cancelled',
				content: { 'application/json': { schema: OkResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(unfollowUserRoute, async (c) => {
		const viewerId = await requireAuth(c.req.raw.headers);
		if (!viewerId) return c.json({ error: 'You must be signed in' }, 401);
		const { userId } = c.req.valid('param');
		nagi.unfollowUser(deps.getDb(), viewerId, userId);
		return c.json({ ok: true }, 200);
	});

	// ---- Activity & Follow Requests ----

	const getActivityRoute = createRoute({
		method: 'get',
		path: '/activity',
		operationId: 'getActivity',
		tags: ['activity'],
		security: authSecurity,
		responses: {
			200: {
				description: 'Notifications and follow requests',
				content: { 'application/json': { schema: ActivityResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(getActivityRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const activity = nagi.getActivity(deps.getDb(), userId);
		return c.json(
			{
				pendingRequests: activity.pendingRequests.map((r) => ({
					...r,
					createdAt: r.createdAt.toISOString()
				})),
				recentFollows: activity.recentFollows.map((f) => ({
					...f,
					createdAt: f.createdAt.toISOString()
				})),
				recentLikes: activity.recentLikes.map((l) => ({
					...l,
					createdAt: l.createdAt.toISOString()
				})),
				followingIds: activity.followingIds,
				pendingFollowingIds: activity.pendingFollowingIds
			},
			200
		);
	});

	const markActivityReadRoute = createRoute({
		method: 'post',
		path: '/activity/read',
		operationId: 'markActivityRead',
		tags: ['activity'],
		security: authSecurity,
		request: {
			body: {
				required: true,
				content: { 'application/json': { schema: MarkActivityReadRequestSchema } }
			}
		},
		responses: {
			200: {
				description: 'Marked read',
				content: { 'application/json': { schema: OkResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(markActivityReadRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const body = c.req.valid('json');
		nagi.markActivityRead(deps.getDb(), userId, body);
		return c.json({ ok: true }, 200);
	});

	const acceptFollowRequestRoute = createRoute({
		method: 'post',
		path: '/follow-requests/{followId}/accept',
		operationId: 'acceptFollowRequest',
		tags: ['activity'],
		security: authSecurity,
		request: { params: FollowIdParamSchema },
		responses: {
			200: {
				description: 'Follow request accepted',
				content: { 'application/json': { schema: OkResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(acceptFollowRequestRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const { followId } = c.req.valid('param');
		nagi.acceptFollowRequest(deps.getDb(), userId, followId);
		return c.json({ ok: true }, 200);
	});

	const declineFollowRequestRoute = createRoute({
		method: 'post',
		path: '/follow-requests/{followId}/decline',
		operationId: 'declineFollowRequest',
		tags: ['activity'],
		security: authSecurity,
		request: { params: FollowIdParamSchema },
		responses: {
			200: {
				description: 'Follow request declined',
				content: { 'application/json': { schema: OkResponseSchema } }
			},
			401: errResponses[401]
		}
	});

	app.openapi(declineFollowRequestRoute, async (c) => {
		const userId = await requireAuth(c.req.raw.headers);
		if (!userId) return c.json({ error: 'You must be signed in' }, 401);
		const { followId } = c.req.valid('param');
		nagi.declineFollowRequest(deps.getDb(), userId, followId);
		return c.json({ ok: true }, 200);
	});

	return app;
}

export function buildOpenAPIDocument() {
	const placeholder: ApiDeps = {
		getDb: () => {
			throw new Error('DB not available during OpenAPI generation');
		},
		getAuth: () => {
			throw new Error('Auth not available during OpenAPI generation');
		}
	};
	const app = createApiApp(placeholder);
	return app.getOpenAPI31Document({
		openapi: '3.1.0',
		info: {
			title: 'Nagi API',
			version: '1.0.0',
			description: 'Shared REST API for Nagi web and native clients'
		},
		servers: [{ url: 'https://nagi.social' }]
	});
}
