import { auth } from "#/lib/auth";
import { MAX_IMAGE_BYTES } from "#/lib/media.server";

export async function requireRequestUserId(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  return session?.user.id ?? null;
}

export function badRequest(error: string, status = 400) {
  return Response.json({ error }, { status });
}

/** Returns image files from a form field, or an error message. */
export function getImageFiles(form: FormData, field: string): File[] | string {
  const files = form.getAll(field).filter((v): v is File => v instanceof File);
  for (const file of files) {
    if (!file.type.startsWith("image/")) return `${file.name} is not an image`;
    if (file.size > MAX_IMAGE_BYTES) return `${file.name} is larger than 15 MB`;
  }
  return files;
}
