import { z } from '@hono/zod-openapi';

export const ErrorResponseSchema = z
	.object({
		error: z.string(),
		code: z.string().optional()
	})
	.openapi('ErrorResponse');

export const OkResponseSchema = z
	.object({
		ok: z.boolean()
	})
	.openapi('OkResponse');

export const ReportRequestSchema = z
	.object({
		targetId: z.string().min(1).max(64),
		postId: z.string().min(1).max(64).optional(),
		reason: z.enum([
			'Harassment or hate',
			'Sexual content',
			'Violence or danger',
			'Spam or impersonation',
			'Privacy violation',
			'Other'
		])
	})
	.openapi('ReportRequest');

export const BlockRequestSchema = z.object({ blocked: z.boolean() }).openapi('BlockRequest');
export const BlockedUsersSchema = z
	.object({
		users: z.array(z.object({ id: z.string(), username: z.string() }).openapi('BlockedUser'))
	})
	.openapi('BlockedUsers');
export const DeleteAccountRequestSchema = z
	.object({ password: z.string().min(1).max(256) })
	.openapi('DeleteAccountRequest');

export const UserSummarySchema = z
	.object({
		id: z.string(),
		username: z.string(),
		name: z.string(),
		image: z.string().nullable(),
		isPublic: z.boolean(),
		bio: z.string()
	})
	.openapi('UserSummary');

export const PostImageSchema = z
	.object({
		key: z.string(),
		width: z.number().int(),
		height: z.number().int()
	})
	.openapi('PostImage');

export const PostViewSchema = z
	.object({
		id: z.string(),
		images: z.array(PostImageSchema),
		caption: z.string(),
		location: z.string(),
		createdAt: z.string(),
		user: UserSummarySchema,
		liked: z.boolean(),
		shareToken: z.string().nullable()
	})
	.openapi('PostView');

export const SignInRequestSchema = z
	.object({
		email: z.string().email(),
		password: z.string().min(1)
	})
	.openapi('SignInRequest');

export const SignUpRequestSchema = z
	.object({
		username: z
			.string()
			.min(3)
			.max(20)
			.regex(/^[a-z0-9_]+$/),
		name: z.string().max(50).optional().default(''),
		email: z.string().email(),
		password: z.string().min(8)
	})
	.openapi('SignUpRequest');

export const AuthSessionResponseSchema = z
	.object({
		token: z.string().nullable(),
		requiresVerification: z.boolean(),
		user: UserSummarySchema
	})
	.openapi('AuthSessionResponse');

export const ViewerResponseSchema = z
	.object({
		user: UserSummarySchema,
		badgeCount: z.number().int(),
		emailEnabled: z.boolean()
	})
	.openapi('ViewerResponse');

export const FeedResponseSchema = z
	.object({
		posts: z.array(PostViewSchema)
	})
	.openapi('FeedResponse');

export const SetLikeRequestSchema = z
	.object({
		liked: z.boolean()
	})
	.openapi('SetLikeRequest');

export const SetLikeResponseSchema = z
	.object({
		liked: z.boolean()
	})
	.openapi('SetLikeResponse');

export const SharePostResponseSchema = z
	.object({
		shareToken: z.string(),
		shareUrl: z.string()
	})
	.openapi('SharePostResponse');

export const FollowStateSchema = z
	.object({
		accepted: z.boolean()
	})
	.openapi('FollowState');

export const UserProfileResponseSchema = z
	.object({
		profileUser: UserSummarySchema,
		isOwnProfile: z.boolean(),
		follow: FollowStateSchema.nullable(),
		canViewPosts: z.boolean(),
		postCount: z.number().int(),
		posts: z.array(PostViewSchema)
	})
	.openapi('UserProfileResponse');

export const MyProfileResponseSchema = z
	.object({
		user: UserSummarySchema,
		emailNewPosts: z.boolean(),
		emailEnabled: z.boolean(),
		postCount: z.number().int(),
		followersCount: z.number().int(),
		followingCount: z.number().int(),
		posts: z.array(PostViewSchema)
	})
	.openapi('MyProfileResponse');

export const UpdateProfileRequestSchema = z
	.object({
		name: z.string().max(50).optional(),
		bio: z.string().max(300).optional(),
		isPublic: z.boolean().optional(),
		emailNewPosts: z.boolean().optional()
	})
	.openapi('UpdateProfileRequest');

export const UpdateProfileResponseSchema = z
	.object({
		user: UserSummarySchema,
		emailNewPosts: z.boolean()
	})
	.openapi('UpdateProfileResponse');

export const FollowersResponseSchema = z
	.object({
		followers: z.array(UserSummarySchema),
		followingIds: z.array(z.string()),
		pendingFollowingIds: z.array(z.string())
	})
	.openapi('FollowersResponse');

export const FollowingResponseSchema = z
	.object({
		following: z.array(UserSummarySchema)
	})
	.openapi('FollowingResponse');

export const SearchUsersResponseSchema = z
	.object({
		users: z.array(UserSummarySchema)
	})
	.openapi('SearchUsersResponse');

export const ActivityFollowItemSchema = z
	.object({
		id: z.string(),
		read: z.boolean(),
		createdAt: z.string(),
		user: UserSummarySchema
	})
	.openapi('ActivityFollowItem');

export const ActivityLikePostSchema = z
	.object({
		id: z.string(),
		images: z.array(PostImageSchema)
	})
	.openapi('ActivityLikePost');

export const ActivityLikeItemSchema = z
	.object({
		id: z.string(),
		read: z.boolean(),
		createdAt: z.string(),
		user: UserSummarySchema,
		post: ActivityLikePostSchema
	})
	.openapi('ActivityLikeItem');

export const ActivityResponseSchema = z
	.object({
		pendingRequests: z.array(ActivityFollowItemSchema),
		recentFollows: z.array(ActivityFollowItemSchema),
		recentLikes: z.array(ActivityLikeItemSchema),
		followingIds: z.array(z.string()),
		pendingFollowingIds: z.array(z.string())
	})
	.openapi('ActivityResponse');

export const MarkActivityReadRequestSchema = z
	.object({
		likeIds: z.array(z.string().min(1).max(64)).max(500),
		followIds: z.array(z.string().min(1).max(64)).max(500)
	})
	.openapi('MarkActivityReadRequest');

export const IdParamSchema = z.object({
	id: z.string().min(1).max(64)
});

export const UsernameParamSchema = z.object({
	username: z.string().min(1).max(64)
});

export const UserIdParamSchema = z.object({
	userId: z.string().min(1).max(64)
});

export const FollowIdParamSchema = z.object({
	followId: z.string().min(1).max(64)
});

export const SearchQuerySchema = z.object({
	q: z.string().max(50).optional().default('')
});
