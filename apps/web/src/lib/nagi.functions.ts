import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders, getRequestUrl } from "@tanstack/react-start/server";

import { db } from "#/db";
import { auth } from "#/lib/auth";
import { emailEnabled } from "#/lib/email.server";
import { deleteMedia } from "#/lib/media.server";
import * as nagi from "#/lib/nagi.server";
import { LIMITS, UserError, parseText } from "#/lib/nagi.server";

async function getSessionUserId() {
  const session = await auth.api.getSession({ headers: getRequestHeaders() });
  return session?.user.id ?? null;
}

async function requireUserId() {
  const id = await getSessionUserId();
  if (!id) throw new UserError("You must be signed in");
  return id;
}

function parseId(input: unknown) {
  if (typeof input !== "string" || !input || input.length > 64) throw new UserError("Invalid id");
  return input;
}

function parseIds(input: unknown) {
  if (!Array.isArray(input) || input.length > 500) throw new UserError("Invalid ids");
  return input.map(parseId);
}

export const getEmailEnabled = createServerFn({ method: "GET" }).handler(() => emailEnabled);

export const getViewer = createServerFn({ method: "GET" }).handler(async () => {
  const id = await getSessionUserId();
  if (!id) return null;
  const { user } = nagi.getMyProfile(db, id);
  return { ...user, badgeCount: nagi.getBadgeCount(db, id) };
});

export const getFeed = createServerFn({ method: "GET" }).handler(async () =>
  nagi.listFeed(db, await requireUserId()),
);

export const getPost = createServerFn({ method: "GET" })
  .validator((data: { id: string }) => ({ id: parseId(data?.id) }))
  .handler(async ({ data }) => nagi.getPost(db, await requireUserId(), data.id));

// Public: share links work without an account.
export const getSharedPost = createServerFn({ method: "GET" })
  .validator((data: { token: string }) => ({ token: parseId(data?.token) }))
  .handler(({ data }) => {
    const post = nagi.getSharedPost(db, data.token);
    if (!post) return null;
    // Link unfurlers need absolute URLs; prefer the configured public origin over the proxied request.
    const origin = process.env.BETTER_AUTH_URL ?? getRequestUrl().origin;
    return { post, origin };
  });

export const enableSharing = createServerFn({ method: "POST" })
  .validator((data: { postId: string }) => ({ postId: parseId(data?.postId) }))
  .handler(async ({ data }) => nagi.enableSharing(db, await requireUserId(), data.postId));

export const disableSharing = createServerFn({ method: "POST" })
  .validator((data: { postId: string }) => ({ postId: parseId(data?.postId) }))
  .handler(async ({ data }) => nagi.disableSharing(db, await requireUserId(), data.postId));

export const getProfile = createServerFn({ method: "GET" })
  .validator((data: { username: string }) => ({ username: parseId(data?.username) }))
  .handler(async ({ data }) => nagi.getProfile(db, await requireUserId(), data.username));

export const getMyProfile = createServerFn({ method: "GET" }).handler(async () => ({
  ...nagi.getMyProfile(db, await requireUserId()),
  emailEnabled,
}));

export const getFollowers = createServerFn({ method: "GET" }).handler(async () =>
  nagi.listFollowers(db, await requireUserId()),
);

export const getFollowing = createServerFn({ method: "GET" }).handler(async () =>
  nagi.listFollowing(db, await requireUserId()),
);

export const getActivity = createServerFn({ method: "GET" }).handler(async () =>
  nagi.getActivity(db, await requireUserId()),
);

export const searchUsers = createServerFn({ method: "GET" })
  .validator((data: { query: string }) => ({
    query: parseText(data?.query, LIMITS.search, "Search"),
  }))
  .handler(async ({ data }) => {
    await requireUserId();
    return nagi.searchUsers(db, data.query);
  });

export const markActivityRead = createServerFn({ method: "POST" })
  .validator((data: { likeIds: string[]; followIds: string[] }) => ({
    likeIds: parseIds(data?.likeIds),
    followIds: parseIds(data?.followIds),
  }))
  .handler(async ({ data }) => nagi.markActivityRead(db, await requireUserId(), data));

export const followUser = createServerFn({ method: "POST" })
  .validator((data: { userId: string }) => ({ userId: parseId(data?.userId) }))
  .handler(async ({ data }) => nagi.followUser(db, await requireUserId(), data.userId));

export const unfollowUser = createServerFn({ method: "POST" })
  .validator((data: { userId: string }) => ({ userId: parseId(data?.userId) }))
  .handler(async ({ data }) => nagi.unfollowUser(db, await requireUserId(), data.userId));

export const acceptFollowRequest = createServerFn({ method: "POST" })
  .validator((data: { followId: string }) => ({ followId: parseId(data?.followId) }))
  .handler(async ({ data }) => nagi.acceptFollowRequest(db, await requireUserId(), data.followId));

export const declineFollowRequest = createServerFn({ method: "POST" })
  .validator((data: { followId: string }) => ({ followId: parseId(data?.followId) }))
  .handler(async ({ data }) => nagi.declineFollowRequest(db, await requireUserId(), data.followId));

export const setLike = createServerFn({ method: "POST" })
  .validator((data: { postId: string; liked: boolean }) => ({
    postId: parseId(data?.postId),
    liked: data?.liked === true,
  }))
  .handler(async ({ data }) => nagi.setLike(db, await requireUserId(), data.postId, data.liked));

export const deletePost = createServerFn({ method: "POST" })
  .validator((data: { postId: string }) => ({ postId: parseId(data?.postId) }))
  .handler(async ({ data }) => {
    const images = nagi.deletePost(db, await requireUserId(), data.postId);
    if (!images) throw new UserError("Post not found");
    await deleteMedia(images);
  });

export const updateProfile = createServerFn({ method: "POST" })
  .validator((data: { name: string; bio: string }) => ({
    name: parseText(data?.name, LIMITS.name, "Name"),
    bio: parseText(data?.bio, LIMITS.bio, "Bio"),
  }))
  .handler(async ({ data }) => nagi.updateProfile(db, await requireUserId(), data));

export const setPublic = createServerFn({ method: "POST" })
  .validator((data: { isPublic: boolean }) => ({ isPublic: data?.isPublic === true }))
  .handler(async ({ data }) => nagi.setPublic(db, await requireUserId(), data.isPublic));

export const setEmailNewPosts = createServerFn({ method: "POST" })
  .validator((data: { enabled: boolean }) => ({ enabled: data?.enabled === true }))
  .handler(async ({ data }) => nagi.setEmailNewPosts(db, await requireUserId(), data.enabled));
