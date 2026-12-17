import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { useState } from "react";

import { Avatar, displayName } from "#/components/avatar";
import { EmptyStateCard } from "#/components/empty-state-card";
import { Post } from "#/components/post";
import { Button } from "#/components/ui/button";
import { followUser, getProfile, unfollowUser } from "#/lib/nagi.functions";

export const Route = createFileRoute("/_app/u/$username")({
  loader: ({ params }) => getProfile({ data: { username: params.username } }),
  head: ({ params }) => ({ meta: [{ title: `@${params.username} - Nagi` }] }),
  component: UserProfile,
});

function UserProfile() {
  const profile = Route.useLoaderData();
  const { viewer } = Route.useRouteContext();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  if (!profile) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-semibold">User not found</h1>
        <p className="text-muted-foreground mt-2">The user you're looking for doesn't exist.</p>
      </div>
    );
  }

  const { profileUser, follow, isOwnProfile, canViewPosts, posts, postCount } = profile;

  async function toggleFollow() {
    setLoading(true);
    try {
      if (follow) await unfollowUser({ data: { userId: profileUser.id } });
      else await followUser({ data: { userId: profileUser.id } });
      await router.invalidate();
    } catch (error) {
      console.error("Failed to update follow:", error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="pt-10 text-center">
        <Avatar user={profileUser} className="mx-auto mb-4 h-20 w-20" iconClassName="h-10 w-10" />
        <h1 className="text-xl font-semibold">{displayName(profileUser)}</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {profileUser.name ? `@${profileUser.username}` : ""}
        </p>
        {profileUser.bio && (
          <p className="text-muted-foreground mx-auto mt-3 max-w-xs text-sm">{profileUser.bio}</p>
        )}

        {canViewPosts && (
          <div className="mt-4">
            <p className="text-lg font-semibold">{postCount}</p>
            <p className="text-muted-foreground text-sm">Posts</p>
          </div>
        )}

        {!isOwnProfile && (
          <div className="mt-4">
            <Button
              size="sm"
              variant={follow ? "secondary" : "default"}
              onClick={toggleFollow}
              disabled={loading}
            >
              {!follow ? "Follow" : follow.accepted ? "Following" : "Requested"}
            </Button>
          </div>
        )}
      </div>

      {!canViewPosts ? (
        <EmptyStateCard
          className="mt-8"
          title="This account is private"
          description="Follow this account to see their posts"
          icon={<Lock />}
        />
      ) : posts.length === 0 ? (
        <EmptyStateCard
          className="mt-8"
          title="No posts yet"
          description="This user hasn't posted anything yet"
        />
      ) : (
        <div className="mt-10 space-y-10">
          {posts.map((post) => (
            <Post key={post.id} post={post} viewerId={viewer.id} />
          ))}
        </div>
      )}
    </>
  );
}
