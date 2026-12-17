import { createFileRoute } from "@tanstack/react-router";
import { Users } from "lucide-react";

import { EmptyStateCard } from "#/components/empty-state-card";
import { FollowBackButton } from "#/components/follow-back-button";
import { UserListItem } from "#/components/user-list-item";
import { getFollowers } from "#/lib/nagi.functions";

export const Route = createFileRoute("/_app/profile/followers")({
  loader: () => getFollowers(),
  head: () => ({ meta: [{ title: "Followers - Nagi" }] }),
  component: Followers,
});

function Followers() {
  const { followers, followingIds, pendingFollowingIds } = Route.useLoaderData();

  return (
    <div className="py-6">
      <h1 className="mb-6 text-xl font-semibold">Followers</h1>
      {followers.length === 0 ? (
        <EmptyStateCard
          title="No followers yet"
          description="When people follow you, they'll appear here"
          icon={<Users />}
        />
      ) : (
        <div className="space-y-2">
          {followers.map((user) => (
            <div
              key={user.id}
              className="bg-card flex items-center justify-between rounded-xl border p-4"
            >
              <UserListItem user={user} className="flex-1" />
              <FollowBackButton
                userId={user.id}
                followingIds={followingIds}
                pendingFollowingIds={pendingFollowingIds}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
