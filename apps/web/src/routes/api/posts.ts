import { createFileRoute } from "@tanstack/react-router";

import { db } from "#/db";
import { MAX_POST_IMAGES, deleteMedia, savePostImage } from "#/lib/media.server";
import { LIMITS, UserError, createPost, parseText } from "#/lib/nagi.server";
import { emailFollowersAboutPost } from "#/lib/post-email.server";
import { badRequest, getImageFiles, requireRequestUserId } from "#/lib/uploads.server";
import type { PostImage } from "#/lib/types";

// Multipart endpoint (rather than a server function) so the client can report upload progress.
export const Route = createFileRoute("/api/posts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireRequestUserId(request);
        if (!userId) return badRequest("You must be signed in", 401);

        const form = await request.formData().catch(() => null);
        if (!form) return badRequest("Invalid form data");
        const files = getImageFiles(form, "images");
        if (typeof files === "string") return badRequest(files);
        if (files.length === 0) return badRequest("At least one image is required");
        if (files.length > MAX_POST_IMAGES)
          return badRequest(`Maximum ${MAX_POST_IMAGES} images allowed`);

        let caption: string, location: string;
        try {
          caption = parseText(form.get("caption"), LIMITS.caption, "Caption");
          location = parseText(form.get("location"), LIMITS.location, "Location");
        } catch (error) {
          if (error instanceof UserError) return badRequest(error.message);
          throw error;
        }

        const images: PostImage[] = [];
        try {
          for (const file of files) {
            images.push(await savePostImage(Buffer.from(await file.arrayBuffer())));
          }
        } catch {
          await deleteMedia(images.map((i) => i.key));
          return badRequest("One of the images couldn't be processed. Try a JPEG or PNG.");
        }

        const id = createPost(db, userId, { images, caption, location });
        // Not awaited so the uploader doesn't wait on email delivery.
        const origin = process.env.BETTER_AUTH_URL ?? new URL(request.url).origin;
        void emailFollowersAboutPost(db, origin, userId, { id, images, caption, location }).catch(
          (error) => console.error("[email] new post notification failed:", error),
        );
        return Response.json({ id });
      },
    },
  },
});
