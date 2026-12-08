import { useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import { followUser } from "#/lib/nagi.functions";

/** Shows follow state towards someone who follows the viewer. */
export function FollowBackButton({
  userId,
  followingIds,
  pendingFollowingIds,
}: {
  userId: string;
  followingIds: string[];
  pendingFollowingIds: string[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  if (followingIds.includes(userId)) {
    return <span className="text-muted-foreground text-sm">Following</span>;
  }
  if (pendingFollowingIds.includes(userId)) {
    return <span className="text-muted-foreground text-sm">Requested</span>;
  }

  async function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await followUser({ data: { userId } });
      await router.invalidate();
    } catch (error) {
      console.error("Failed to follow back:", error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button size="sm" onClick={handleClick} disabled={loading}>
      {loading ? "Following..." : "Follow back"}
    </Button>
  );
}
