import { Image } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "#/lib/utils";

export function EmptyStateCard({
  title,
  description,
  className,
  icon,
}: {
  title: string;
  description: string;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <div className={cn("bg-card rounded-xl border p-8 text-center", className)}>
      <div className="bg-muted mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full [&>svg]:text-muted-foreground [&>svg]:h-6 [&>svg]:w-6">
        {icon ?? <Image />}
      </div>
      <h2 className="font-medium">{title}</h2>
      <p className="text-muted-foreground mt-1 text-sm">{description}</p>
    </div>
  );
}
