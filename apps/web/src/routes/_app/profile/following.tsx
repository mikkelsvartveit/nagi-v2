import { createFileRoute } from "@tanstack/react-router";
import { Users } from "lucide-react";

import { EmptyStateCard } from "#/components/empty-state-card";
import { UserListItem } from "#/components/user-list-item";
import { getFollowing } from "#/lib/nagi.functions";

export const Route = createFileRoute("/_app/profile/following")({
  loader: () => getFollowing(),
  head: () => ({ meta: [{ title: "Following - Nagi" }] }),
  component: Following,
});

function Following() {
  const following = Route.useLoaderData();

  return (
    <div className="py-6">
      <h1 className="mb-6 text-xl font-semibold">Following</h1>
      {following.length === 0 ? (
        <EmptyStateCard
          title="Not following anyone yet"
          description="When you follow people, they'll appear here"
          icon={<Users />}
        />
      ) : (
        <div className="space-y-2">
          {following.map((user) => (
            <UserListItem key={user.id} user={user} className="bg-card rounded-xl border p-4" />
          ))}
        </div>
      )}
    </div>
  );
}
