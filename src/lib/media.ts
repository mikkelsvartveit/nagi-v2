// Media keys are random hex ids; each maps to processed WebP files under /media.
export function mediaUrl(key: string, variant: "full" | "thumb" = "full") {
  return `/media/${key}${variant === "thumb" ? "-thumb" : ""}.webp`;
}
