import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Avatar } from "#/components/avatar";
import type { UserSummary } from "#/lib/types";
import { cn } from "#/lib/utils";

export function UserListItem({
  user,
  className,
  avatarClassName = "h-10 w-10",
  trailing,
}: {
  user: UserSummary;
  className?: string;
  avatarClassName?: string;
  trailing?: ReactNode;
}) {
  return (
    <Link
      to="/u/$username"
      params={{ username: user.username }}
      className={cn("flex min-w-0 items-center gap-3", className)}
    >
      <Avatar user={user} className={avatarClassName} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{user.name || `@${user.username}`}</p>
        {user.name && <p className="text-muted-foreground truncate text-sm">@{user.username}</p>}
      </div>
      {trailing}
    </Link>
  );
}
