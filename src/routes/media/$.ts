import { createFileRoute } from "@tanstack/react-router";

import { readMedia } from "#/lib/media.server";

// Media keys are random and never reused, so files can be cached forever.
export const Route = createFileRoute("/media/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const file = await readMedia(params._splat ?? "");
        if (!file) return new Response("Not found", { status: 404 });
        return new Response(new Uint8Array(file), {
          headers: {
            "Content-Type": "image/webp",
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      },
    },
  },
});
