import { User } from "lucide-react";

import { mediaUrl } from "#/lib/media";
import { cn } from "#/lib/utils";

export function Avatar({
  user,
  className = "h-10 w-10",
  iconClassName = "h-5 w-5",
}: {
  user: { username: string; image: string | null };
  className?: string;
  iconClassName?: string;
}) {
  return (
    <div
      className={cn(
        "bg-muted flex shrink-0 items-center justify-center overflow-hidden rounded-full",
        className,
      )}
    >
      {user.image ? (
        <img
          src={mediaUrl(user.image)}
          alt={user.username}
          className="h-full w-full object-cover"
        />
      ) : (
        <User className={cn("text-muted-foreground", iconClassName)} />
      )}
    </div>
  );
}

export function displayName(user: { name: string; username: string }) {
  return user.name || `@${user.username}`;
}
