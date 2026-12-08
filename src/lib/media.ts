// Media keys are random hex ids; each maps to processed WebP files served from /media.
// URLs have no extension so the Vite dev server passes them through to the route.
export function mediaUrl(key: string, variant: "full" | "thumb" = "full") {
  return `/media/${key}${variant === "thumb" ? "-thumb" : ""}`;
}
