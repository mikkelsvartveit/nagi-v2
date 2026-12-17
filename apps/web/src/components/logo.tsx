import { cn } from "#/lib/utils";

export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <img
      src="/favicon.svg"
      alt="Nagi logo"
      className={cn("mx-auto", size === "lg" ? "mb-6 h-20 w-20" : "mb-4 h-16 w-16")}
    />
  );
}
