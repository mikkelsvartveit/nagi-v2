import { randomInt, randomUUID } from 'node:crypto';
import { and, count, desc, eq, gte, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';

import type { DB } from './db/index.ts';
import {
	account,
	blocks,
	follows,
	likes,
	posts,
	reports,
	user,
	verification
} from './db/schema.ts';
import { verifyPassword } from './password.ts';
import type { PostImage, PostView, UserSummary } from '../types.ts';

export type { PostView, UserSummary };

const LIST_LIMIT = 50;
const ACTIVITY_LIMIT = 100;

export const LIMITS = { name: 50, bio: 300, caption: 2200, location: 100, search: 50 };

export class UserError extends Error {}

export function violatesRules(text: string) {
	const normalized = text
		.normalize('NFKC')
		.toLowerCase()
		.replace(/[\p{Cf}_]+/gu, ' ');
	return /\b(kill yourself|go die|i(?:'ll| will) (?:kill|rape) you|send nudes|child porn|rape threats|kys|nigg(?:er|a)s?|faggots?|heil hitler)\b/i.test(
		normalized.replace(/\s+/g, ' ')
	);
}

export function parseText(input: unknown, max: number, field: string) {
	if (input === undefined || input === null) return '';
	if (typeof input !== 'string') throw new UserError(`${field} must be text`);
	const value = input.trim();
	if (value.length > max) throw new UserError(`${field} must be at most ${max} characters`);
	if (violatesRules(value)) throw new UserError(`${field} conflicts with the community rules.`);
	return value;
}

const userColumns = {
	id: user.id,
	username: user.username,
	name: user.name,
	image: user.image,
	isPublic: user.isPublic,
	bio: user.bio
};

function visibleUser(viewerId: string) {
	return and(
		eq(user.suspended, false),
		sql`not exists (
		select 1 from ${blocks} where
		(${blocks.blockerId} = ${viewerId} and ${blocks.blockedId} = ${user.id}) or
		(${blocks.blockedId} = ${viewerId} and ${blocks.blockerId} = ${user.id})
	)`
	);
}

export function getUser(db: DB, id: string, viewerId = id): UserSummary | null {
	return (
		db
			.select(userColumns)
			.from(user)
			.where(and(eq(user.id, id), visibleUser(viewerId)))
			.get() ?? null
	);
}

export function listBlocked(db: DB, viewerId: string) {
	return db
		.select({ id: user.id, username: user.username })
		.from(blocks)
		.innerJoin(user, eq(blocks.blockedId, user.id))
		.where(eq(blocks.blockerId, viewerId))
		.orderBy(user.username)
		.all();
}

export function setBlock(db: DB, viewerId: string, targetId: string, blocked: boolean) {
	if (!blocked) {
		db.delete(blocks)
			.where(and(eq(blocks.blockerId, viewerId), eq(blocks.blockedId, targetId)))
			.run();
		return;
	}
	if (targetId === viewerId || !getUser(db, targetId)) throw new UserError('Invalid account');
	db.transaction((tx) => {
		tx.insert(blocks)
			.values({ blockerId: viewerId, blockedId: targetId })
			.onConflictDoNothing()
			.run();
		for (const [from, to] of [
			[viewerId, targetId],
			[targetId, viewerId]
		]) {
			tx.delete(follows)
				.where(and(eq(follows.followerId, from), eq(follows.followingId, to)))
				.run();
			tx.delete(likes)
				.where(
					and(
						eq(likes.userId, from),
						inArray(
							likes.postId,
							tx.select({ id: posts.id }).from(posts).where(eq(posts.userId, to))
						)
					)
				)
				.run();
		}
	});
}

export function reportContent(
	db: DB,
	reporterId: string,
	input: { targetId: string; postId?: string; reason: string }
) {
	const { targetId, postId, reason } = input;
	if (
		reporterId === targetId ||
		!getUser(db, targetId, reporterId) ||
		(postId && getPost(db, reporterId, postId)?.user.id !== targetId)
	)
		throw new UserError('Content unavailable');
	const recent = db
		.select()
		.from(reports)
		.where(
			and(
				eq(reports.reporterId, reporterId),
				gte(reports.createdAt, new Date(Date.now() - 3600000))
			)
		)
		.all();
	if (recent.some((r) => r.targetId === targetId && r.postId === (postId ?? null))) return null;
	if (recent.length >= 20) throw new UserError('Too many reports. Please contact support.');
	const id = randomUUID();
	db.insert(reports).values({ id, reporterId, targetId, postId, reason }).run();
	return id;
}

export async function deleteAccount(db: DB, viewerId: string, password: string) {
	const credential = db
		.select({ hash: account.password })
		.from(account)
		.where(and(eq(account.userId, viewerId), eq(account.providerId, 'credential')))
		.get();
	if (!credential?.hash || !(await verifyPassword({ hash: credential.hash, password })))
		throw new UserError('Incorrect password');
	return db.transaction((tx) => {
		const keys = tx
			.select({ images: posts.images })
			.from(posts)
			.where(eq(posts.userId, viewerId))
			.all()
			.flatMap((p) => p.images.map((i) => i.key));
		const deleted = tx
			.delete(user)
			.where(eq(user.id, viewerId))
			.returning({ image: user.image, email: user.email })
			.get();
		if (!deleted) throw new UserError('Account unavailable');
		tx.delete(verification)
			.where(or(eq(verification.value, viewerId), eq(verification.identifier, deleted.email)))
			.run();
		if (deleted.image) keys.push(deleted.image);
		return keys;
	});
}

const acceptedFollowingOf = (db: DB, viewerId: string) =>
	db
		.select({ id: follows.followingId })
		.from(follows)
		.where(and(eq(follows.followerId, viewerId), eq(follows.accepted, true)));

function canViewPostsOf(db: DB, viewerId: string, owner: { id: string; isPublic: boolean }) {
	if (owner.id === viewerId || owner.isPublic) return true;
	return !!db
		.select({ id: follows.id })
		.from(follows)
		.where(
			and(
				eq(follows.followerId, viewerId),
				eq(follows.followingId, owner.id),
				eq(follows.accepted, true)
			)
		)
		.get();
}

function selectPosts(db: DB, viewerId: string, where: SQL | undefined, limit = LIST_LIMIT) {
	return db
		.select({
			id: posts.id,
			images: posts.images,
			caption: posts.caption,
			location: posts.location,
			createdAt: posts.createdAt,
			user: userColumns,
			// Only the owner may see the share token.
			shareToken: sql<
				string | null
			>`case when ${posts.userId} = ${viewerId} then ${posts.shareToken} end`,
			liked:
				sql<boolean>`exists(select 1 from ${likes} where ${likes.postId} = ${posts.id} and ${likes.userId} = ${viewerId})`.mapWith(
					Boolean
				)
		})
		.from(posts)
		.innerJoin(user, eq(posts.userId, user.id))
		.where(and(where, visibleUser(viewerId)))
		.orderBy(desc(posts.createdAt))
		.limit(limit)
		.all() satisfies PostView[];
}

function countPosts(db: DB, userId: string) {
	return db.select({ n: count() }).from(posts).where(eq(posts.userId, userId)).get()?.n ?? 0;
}

export function listFeed(db: DB, viewerId: string) {
	return selectPosts(
		db,
		viewerId,
		or(eq(posts.userId, viewerId), inArray(posts.userId, acceptedFollowingOf(db, viewerId)))
	);
}

export function getPost(db: DB, viewerId: string, postId: string) {
	const [post] = selectPosts(db, viewerId, eq(posts.id, postId), 1);
	if (!post || !canViewPostsOf(db, viewerId, post.user)) return null;
	return post;
}

/** A post anyone holding its share link may view, regardless of account privacy. */
export function getSharedPost(db: DB, token: string, viewerId = '') {
	const [post] = selectPosts(db, viewerId, eq(posts.shareToken, token), 1);
	return post ?? null;
}

const TOKEN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
// 16 alphanumeric chars ≈ 95 bits, so links can't be guessed.
const newShareToken = () => Array.from({ length: 16 }, () => TOKEN_CHARS[randomInt(62)]).join('');

/** Returns the post's share token, creating one if sharing was off. Owner only. */
export function enableSharing(db: DB, viewerId: string, postId: string) {
	const owned = and(eq(posts.id, postId), eq(posts.userId, viewerId));
	db.update(posts)
		.set({ shareToken: newShareToken() })
		.where(and(owned, isNull(posts.shareToken)))
		.run();
	const token = db.select({ token: posts.shareToken }).from(posts).where(owned).get()?.token;
	if (!token) throw new UserError('Post not found');
	return token;
}

export function disableSharing(db: DB, viewerId: string, postId: string) {
	db.update(posts)
		.set({ shareToken: null })
		.where(and(eq(posts.id, postId), eq(posts.userId, viewerId)))
		.run();
}

export function getProfile(db: DB, viewerId: string, username: string) {
	const profileUser = db
		.select(userColumns)
		.from(user)
		.where(and(eq(user.username, username), visibleUser(viewerId)))
		.get();
	if (!profileUser) return null;
	const isOwnProfile = profileUser.id === viewerId;
	const follow = isOwnProfile
		? null
		: (db
				.select({ accepted: follows.accepted })
				.from(follows)
				.where(and(eq(follows.followerId, viewerId), eq(follows.followingId, profileUser.id)))
				.get() ?? null);
	const canViewPosts = isOwnProfile || profileUser.isPublic || !!follow?.accepted;
	return {
		profileUser,
		isOwnProfile,
		follow,
		canViewPosts,
		postCount: canViewPosts ? countPosts(db, profileUser.id) : 0,
		posts: canViewPosts ? selectPosts(db, viewerId, eq(posts.userId, profileUser.id)) : []
	};
}

function countFollows(
	db: DB,
	column: typeof follows.followerId | typeof follows.followingId,
	userId: string
) {
	return (
		db
			.select({ n: count() })
			.from(follows)
			.where(and(eq(column, userId), eq(follows.accepted, true)))
			.get()?.n ?? 0
	);
}

export function getMyProfile(db: DB, viewerId: string) {
	const me = getUser(db, viewerId);
	if (!me) throw new UserError('User not found');
	const settings = db
		.select({ emailNewPosts: user.emailNewPosts })
		.from(user)
		.where(eq(user.id, viewerId))
		.get();
	return {
		user: me,
		emailNewPosts: settings?.emailNewPosts ?? true,
		postCount: countPosts(db, viewerId),
		followersCount: countFollows(db, follows.followingId, viewerId),
		followingCount: countFollows(db, follows.followerId, viewerId),
		posts: selectPosts(db, viewerId, eq(posts.userId, viewerId))
	};
}

/** IDs of users the viewer follows, split by whether the request was accepted. */
export function getOutgoingFollows(db: DB, viewerId: string) {
	const rows = db
		.select({ id: follows.followingId, accepted: follows.accepted })
		.from(follows)
		.where(eq(follows.followerId, viewerId))
		.all();
	return {
		followingIds: rows.filter((r) => r.accepted).map((r) => r.id),
		pendingFollowingIds: rows.filter((r) => !r.accepted).map((r) => r.id)
	};
}

export function listFollowers(db: DB, viewerId: string) {
	const followers = db
		.select(userColumns)
		.from(follows)
		.innerJoin(user, eq(follows.followerId, user.id))
		.where(and(eq(follows.followingId, viewerId), eq(follows.accepted, true)))
		.orderBy(desc(follows.createdAt))
		.all();
	return { followers, ...getOutgoingFollows(db, viewerId) };
}

export function listFollowing(db: DB, viewerId: string) {
	return db
		.select(userColumns)
		.from(follows)
		.innerJoin(user, eq(follows.followingId, user.id))
		.where(and(eq(follows.followerId, viewerId), eq(follows.accepted, true)))
		.orderBy(desc(follows.createdAt))
		.all();
}

export function getActivity(db: DB, viewerId: string) {
	const incoming = (accepted: boolean) =>
		db
			.select({
				id: follows.id,
				read: follows.read,
				createdAt: follows.createdAt,
				user: userColumns
			})
			.from(follows)
			.innerJoin(user, eq(follows.followerId, user.id))
			.where(and(eq(follows.followingId, viewerId), eq(follows.accepted, accepted)))
			.orderBy(desc(follows.createdAt))
			.limit(ACTIVITY_LIMIT)
			.all();

	const recentLikes = db
		.select({
			id: likes.id,
			read: likes.read,
			createdAt: likes.createdAt,
			user: userColumns,
			post: { id: posts.id, images: posts.images }
		})
		.from(likes)
		.innerJoin(posts, eq(likes.postId, posts.id))
		.innerJoin(user, eq(likes.userId, user.id))
		.where(eq(posts.userId, viewerId))
		.orderBy(desc(likes.createdAt))
		.limit(ACTIVITY_LIMIT)
		.all();

	return {
		pendingRequests: incoming(false),
		recentFollows: incoming(true),
		recentLikes,
		...getOutgoingFollows(db, viewerId)
	};
}

export function markActivityRead(
	db: DB,
	viewerId: string,
	ids: { likeIds: string[]; followIds: string[] }
) {
	if (ids.likeIds.length > 0) {
		db.update(likes)
			.set({ read: true })
			.where(
				and(
					inArray(likes.id, ids.likeIds),
					inArray(
						likes.postId,
						db.select({ id: posts.id }).from(posts).where(eq(posts.userId, viewerId))
					)
				)
			)
			.run();
	}
	if (ids.followIds.length > 0) {
		db.update(follows)
			.set({ read: true })
			.where(and(inArray(follows.id, ids.followIds), eq(follows.followingId, viewerId)))
			.run();
	}
}

export function getBadgeCount(db: DB, viewerId: string) {
	const followCount =
		db
			.select({ n: count() })
			.from(follows)
			.where(
				and(
					eq(follows.followingId, viewerId),
					or(eq(follows.accepted, false), eq(follows.read, false))
				)
			)
			.get()?.n ?? 0;
	const likeCount =
		db
			.select({ n: count() })
			.from(likes)
			.innerJoin(posts, eq(likes.postId, posts.id))
			.where(and(eq(posts.userId, viewerId), eq(likes.read, false)))
			.get()?.n ?? 0;
	return followCount + likeCount;
}

export function followUser(db: DB, viewerId: string, targetId: string) {
	if (viewerId === targetId) throw new UserError("You can't follow yourself");
	const target = getUser(db, targetId, viewerId);
	if (!target) throw new UserError('User not found');
	db.insert(follows)
		.values({
			id: randomUUID(),
			followerId: viewerId,
			followingId: targetId,
			accepted: target.isPublic
		})
		.onConflictDoNothing()
		.run();
}

/** Unfollows, or cancels a pending request. */
export function unfollowUser(db: DB, viewerId: string, targetId: string) {
	db.delete(follows)
		.where(and(eq(follows.followerId, viewerId), eq(follows.followingId, targetId)))
		.run();
}

export function acceptFollowRequest(db: DB, viewerId: string, followId: string) {
	db.update(follows)
		.set({ accepted: true, read: true })
		.where(and(eq(follows.id, followId), eq(follows.followingId, viewerId)))
		.run();
}

export function declineFollowRequest(db: DB, viewerId: string, followId: string) {
	db.delete(follows)
		.where(
			and(eq(follows.id, followId), eq(follows.followingId, viewerId), eq(follows.accepted, false))
		)
		.run();
}

export function setLike(db: DB, viewerId: string, postId: string, liked: boolean) {
	if (!liked) {
		db.delete(likes)
			.where(and(eq(likes.userId, viewerId), eq(likes.postId, postId)))
			.run();
		return;
	}
	if (!getPost(db, viewerId, postId)) throw new UserError('Post not found');
	db.insert(likes)
		.values({ id: randomUUID(), userId: viewerId, postId })
		.onConflictDoNothing()
		.run();
}

export function createPost(
	db: DB,
	userId: string,
	input: { images: PostImage[]; caption: string; location: string }
) {
	if (input.images.length === 0) throw new UserError('At least one image is required');
	const id = randomUUID();
	db.insert(posts)
		.values({ id, userId, images: input.images, caption: input.caption, location: input.location })
		.run();
	return id;
}

/** Returns the deleted post's media keys, or null if the viewer doesn't own it. */
export function deletePost(db: DB, viewerId: string, postId: string) {
	const post = db
		.delete(posts)
		.where(and(eq(posts.id, postId), eq(posts.userId, viewerId)))
		.returning({ images: posts.images })
		.get();
	return post?.images.map((i) => i.key) ?? null;
}

export function searchUsers(db: DB, query: string, viewerId = '') {
	const q = query.trim().toLowerCase();
	if (!q) return [];
	const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
	return db
		.select(userColumns)
		.from(user)
		.where(
			and(
				visibleUser(viewerId),
				sql`(lower(${user.username}) like ${pattern} escape '\\' or lower(${user.name}) like ${pattern} escape '\\')`
			)
		)
		.orderBy(user.username)
		.limit(20)
		.all();
}

export function updateProfile(db: DB, userId: string, patch: { name?: string; bio?: string }) {
	db.update(user).set(patch).where(eq(user.id, userId)).run();
}

export function setPublic(db: DB, userId: string, isPublic: boolean) {
	db.update(user).set({ isPublic }).where(eq(user.id, userId)).run();
}

export function setEmailNewPosts(db: DB, userId: string, enabled: boolean) {
	db.update(user).set({ emailNewPosts: enabled }).where(eq(user.id, userId)).run();
}

/** Verified email addresses of accepted followers who want new-post emails. */
export function listNewPostRecipients(db: DB, authorId: string) {
	return db
		.select({ email: user.email })
		.from(follows)
		.innerJoin(user, eq(follows.followerId, user.id))
		.where(
			and(
				eq(follows.followingId, authorId),
				eq(follows.accepted, true),
				eq(user.emailNewPosts, true),
				eq(user.emailVerified, true)
			)
		)
		.all()
		.map((r) => r.email);
}

/** Returns the previous avatar key so the caller can delete it. */
export function setAvatar(db: DB, userId: string, key: string) {
	const previous = getUser(db, userId)?.image ?? null;
	db.update(user).set({ image: key }).where(eq(user.id, userId)).run();
	return previous;
}
