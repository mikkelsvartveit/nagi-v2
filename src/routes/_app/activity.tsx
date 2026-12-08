import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { Bell, Image } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { Avatar, displayName } from "#/components/avatar";
import { EmptyStateCard } from "#/components/empty-state-card";
import { FollowBackButton } from "#/components/follow-back-button";
import { Button } from "#/components/ui/button";
import { mediaUrl } from "#/lib/media";
import {
  acceptFollowRequest,
  declineFollowRequest,
  getActivity,
  markActivityRead,
} from "#/lib/nagi.functions";
import type { UserSummary } from "#/lib/types";
import { formatDate } from "#/lib/utils";

export const Route = createFileRoute("/_app/activity")({
  loader: () => getActivity(),
  head: () => ({ meta: [{ title: "Activity - Nagi" }] }),
  component: Activity,
});

function Activity() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const [processing, setProcessing] = useState<string | null>(null);

  // Mark unread items as read once seen, then refresh the nav badge.
  const unreadLikeIds = data.recentLikes.filter((l) => !l.read).map((l) => l.id);
  const unreadFollowIds = data.recentFollows.filter((f) => !f.read).map((f) => f.id);
  const unreadKey = [...unreadLikeIds, ...unreadFollowIds].join();
  useEffect(() => {
    if (!unreadKey) return;
    void markActivityRead({ data: { likeIds: unreadLikeIds, followIds: unreadFollowIds } })
      .then(() => router.invalidate())
      .catch((error) => console.error("Failed to mark activity as read:", error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadKey]);

  async function respond(followId: string, accept: boolean) {
    setProcessing(followId);
    try {
      if (accept) await acceptFollowRequest({ data: { followId } });
      else await declineFollowRequest({ data: { followId } });
      await router.invalidate();
    } catch (error) {
      console.error("Failed to respond to follow request:", error);
    } finally {
      setProcessing(null);
    }
  }

  const followBack = (user: UserSummary) => (
    <FollowBackButton
      userId={user.id}
      followingIds={data.followingIds}
      pendingFollowingIds={data.pendingFollowingIds}
    />
  );

  const items = [
    ...data.pendingRequests.map((r) => ({
      key: `request-${r.id}`,
      createdAt: r.createdAt,
      node: (
        <ActivityRow user={r.user} createdAt={r.createdAt} showUsername>
          <div className="flex shrink-0 gap-2">
            <Button size="sm" onClick={() => respond(r.id, true)} disabled={processing === r.id}>
              Accept
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => respond(r.id, false)}
              disabled={processing === r.id}
            >
              Decline
            </Button>
          </div>
        </ActivityRow>
      ),
    })),
    ...data.recentFollows.map((f) => ({
      key: `follow-${f.id}`,
      createdAt: f.createdAt,
      node: (
        <ActivityRow user={f.user} createdAt={f.createdAt} action="started following you">
          {followBack(f.user)}
        </ActivityRow>
      ),
    })),
    ...data.recentLikes.map((l) => ({
      key: `like-${l.id}`,
      createdAt: l.createdAt,
      node: (
        <ActivityRow user={l.user} createdAt={l.createdAt} action="liked your post">
          <Link
            to="/post/$id"
            params={{ id: l.post.id }}
            className="bg-muted flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded"
          >
            {l.post.images[0] ? (
              <img
                src={mediaUrl(l.post.images[0].key, "thumb")}
                alt="Post"
                className="h-full w-full object-cover"
              />
            ) : (
              <Image className="text-muted-foreground h-5 w-5" />
            )}
          </Link>
        </ActivityRow>
      ),
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="pt-6">
      <h1 className="mb-6 text-xl font-semibold">Activity</h1>
      {items.length === 0 ? (
        <EmptyStateCard
          title="No activity"
          description="When people interact with your account, you'll see it here"
          icon={<Bell />}
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.key}>{item.node}</div>
          ))}
        </div>
      )}
    </div>
  );
}

function ActivityRow({
  user,
  createdAt,
  action,
  showUsername,
  children,
}: {
  user: UserSummary;
  createdAt: Date;
  action?: string;
  showUsername?: boolean;
  children: ReactNode;
}) {
  const profileLink = (className: string) => (
    <Link to="/u/$username" params={{ username: user.username }} className={className}>
      {displayName(user)}
    </Link>
  );
  return (
    <div className="bg-card flex items-center gap-3 rounded-xl border p-4">
      <Link to="/u/$username" params={{ username: user.username }}>
        <Avatar user={user} className="h-11 w-11" />
      </Link>
      <div className="min-w-0 flex-1">
        {action ? (
          <p className="text-sm">
            {profileLink("font-medium hover:underline")} {action}
          </p>
        ) : (
          profileLink("block truncate font-medium hover:underline")
        )}
        <p className="text-muted-foreground truncate text-xs" suppressHydrationWarning>
          {showUsername && user.name && <>@{user.username} &middot; </>}
          {formatDate(createdAt, { month: "short", day: "numeric" })}
        </p>
      </div>
      {children}
    </div>
  );
}
