import { createFileRoute } from "@tanstack/react-router";

import { db } from "#/db";
import { deleteMedia, saveAvatar } from "#/lib/media.server";
import { setAvatar } from "#/lib/nagi.server";
import { badRequest, getImageFiles, requireRequestUserId } from "#/lib/uploads.server";

export const Route = createFileRoute("/api/avatar")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = await requireRequestUserId(request);
        if (!userId) return badRequest("You must be signed in", 401);

        const form = await request.formData().catch(() => null);
        if (!form) return badRequest("Invalid form data");
        const files = getImageFiles(form, "avatar");
        if (typeof files === "string") return badRequest(files);
        if (files.length !== 1) return badRequest("Choose one image");

        let key: string;
        try {
          key = await saveAvatar(Buffer.from(await files[0].arrayBuffer()));
        } catch {
          return badRequest("The image couldn't be processed. Try a JPEG or PNG.");
        }
        const previous = setAvatar(db, userId, key);
        if (previous) await deleteMedia([previous]);
        return Response.json({ image: key });
      },
    },
  },
});
