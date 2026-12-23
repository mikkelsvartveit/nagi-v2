import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

import type { PostImage } from '../../types.ts';

const now = sql`(cast(unixepoch('subsecond') * 1000 as integer))`;

export const user = sqliteTable('user', {
	id: text('id').primaryKey(),
	// Optional display name; empty string when unset.
	name: text('name').notNull(),
	email: text('email').notNull().unique(),
	emailVerified: integer('email_verified', { mode: 'boolean' }).default(false).notNull(),
	// Avatar media key (see src/lib/media.ts), not a URL.
	image: text('image'),
	username: text('username').notNull().unique(),
	bio: text('bio').default('').notNull(),
	isPublic: integer('is_public', { mode: 'boolean' }).default(false).notNull(),
	suspended: integer('suspended', { mode: 'boolean' }).default(false).notNull(),
	// Email me when someone I follow posts.
	emailNewPosts: integer('email_new_posts', { mode: 'boolean' }).default(true).notNull(),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(now).notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
		.default(now)
		.$onUpdate(() => new Date())
		.notNull()
});

export const session = sqliteTable(
	'session',
	{
		id: text('id').primaryKey(),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
		token: text('token').notNull().unique(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(now).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
			.$onUpdate(() => new Date())
			.notNull(),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' })
	},
	(t) => [index('session_user_id_idx').on(t.userId)]
);

export const account = sqliteTable(
	'account',
	{
		id: text('id').primaryKey(),
		accountId: text('account_id').notNull(),
		providerId: text('provider_id').notNull(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		accessToken: text('access_token'),
		refreshToken: text('refresh_token'),
		idToken: text('id_token'),
		accessTokenExpiresAt: integer('access_token_expires_at', { mode: 'timestamp_ms' }),
		refreshTokenExpiresAt: integer('refresh_token_expires_at', { mode: 'timestamp_ms' }),
		scope: text('scope'),
		password: text('password'),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(now).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
			.$onUpdate(() => new Date())
			.notNull()
	},
	(t) => [index('account_user_id_idx').on(t.userId)]
);

export const verification = sqliteTable(
	'verification',
	{
		id: text('id').primaryKey(),
		identifier: text('identifier').notNull(),
		value: text('value').notNull(),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(now).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
			.default(now)
			.$onUpdate(() => new Date())
			.notNull()
	},
	(t) => [index('verification_identifier_idx').on(t.identifier)]
);

export const posts = sqliteTable(
	'posts',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		// Ordered media keys with dimensions.
		images: text('images', { mode: 'json' }).$type<PostImage[]>().notNull(),
		caption: text('caption').default('').notNull(),
		location: text('location').default('').notNull(),
		// Unguessable token for the public share link; null when sharing is off.
		shareToken: text('share_token').unique(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(now).notNull()
	},
	(t) => [index('posts_user_created_idx').on(t.userId, t.createdAt)]
);

export const likes = sqliteTable(
	'likes',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		postId: text('post_id')
			.notNull()
			.references(() => posts.id, { onDelete: 'cascade' }),
		read: integer('read', { mode: 'boolean' }).default(false).notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(now).notNull()
	},
	(t) => [
		uniqueIndex('likes_user_post_idx').on(t.userId, t.postId),
		index('likes_post_idx').on(t.postId)
	]
);

export const blocks = sqliteTable(
	'blocks',
	{
		blockerId: text('blocker_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		blockedId: text('blocked_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' })
	},
	(t) => [
		uniqueIndex('blocks_pair_idx').on(t.blockerId, t.blockedId),
		index('blocks_target_idx').on(t.blockedId)
	]
);

export const reports = sqliteTable('reports', {
	id: text('id').primaryKey(),
	reporterId: text('reporter_id').references(() => user.id, { onDelete: 'set null' }),
	targetId: text('target_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	postId: text('post_id').references(() => posts.id, { onDelete: 'cascade' }),
	reason: text('reason').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(now).notNull()
});

export const follows = sqliteTable(
	'follows',
	{
		id: text('id').primaryKey(),
		followerId: text('follower_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		followingId: text('following_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		accepted: integer('accepted', { mode: 'boolean' }).default(false).notNull(),
		read: integer('read', { mode: 'boolean' }).default(false).notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(now).notNull()
	},
	(t) => [
		uniqueIndex('follows_pair_idx').on(t.followerId, t.followingId),
		index('follows_following_idx').on(t.followingId)
	]
);
