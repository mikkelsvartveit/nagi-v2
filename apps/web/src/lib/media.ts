// Media keys are random hex ids; each maps to processed WebP files served from /media.
// URLs have no extension so the Vite dev server passes them through to the route.
export function mediaUrl(key: string, variant: "full" | "thumb" = "full") {
  return `/media/${key}${variant === "thumb" ? "-thumb" : ""}`;
}

// Link preview image size; 1.91:1 is what iMessage, WhatsApp etc. render as a large card.
export const SHARE_IMAGE = { width: 1200, height: 630 };
