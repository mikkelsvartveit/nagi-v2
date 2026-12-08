import { Image } from "lucide-react";

import { cn } from "#/lib/utils";

export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <div
      className={cn(
        "bg-primary mx-auto flex items-center justify-center rounded-2xl",
        size === "lg" ? "mb-6 h-20 w-20" : "mb-4 h-16 w-16",
      )}
    >
      <Image className={cn("text-primary-foreground", size === "lg" ? "h-10 w-10" : "h-8 w-8")} />
    </div>
  );
}
