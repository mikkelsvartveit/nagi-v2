import { createFileRoute } from "@tanstack/react-router";

import { db } from "#/db";
import { getSharedPost } from "#/lib/nagi.server";
import { renderShareImage } from "#/lib/share-image.server";

// Link preview image for a shared post (see /s/$token).
export const Route = createFileRoute("/og/$token")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const post = getSharedPost(db, params.token);
        const image = post && (await renderShareImage(post.images));
        if (!image) return new Response("Not found", { status: 404 });
        return new Response(new Uint8Array(image), {
          headers: {
            "Content-Type": "image/jpeg",
            "Cache-Control": "public, max-age=86400",
          },
        });
      },
    },
  },
});
