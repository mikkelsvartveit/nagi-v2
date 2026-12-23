import { getAuth } from './auth.ts';
import { MAX_IMAGE_BYTES } from './media.ts';

export async function requireRequestUserId(request: Request) {
	const session = await getAuth().api.getSession({ headers: request.headers });
	return session?.user.id ?? null;
}

export function badRequest(error: string, status = 400) {
	return Response.json({ error }, { status });
}

export async function readUpload(request: Request) {
	try {
		return await request.formData();
	} catch (error) {
		if (error instanceof Error && 'status' in error && error.status === 413) {
			return badRequest('Upload too large. Try fewer or smaller photos.', 413);
		}
		return badRequest('Invalid form data');
	}
}

/** Returns image files from a form field, or an error message. */
export function getImageFiles(form: FormData, field: string): File[] | string {
	const files = form.getAll(field).filter((v): v is File => v instanceof File);
	for (const file of files) {
		if (!file.type.startsWith('image/')) return `${file.name} is not an image`;
		if (file.size > MAX_IMAGE_BYTES) return `${file.name} is larger than 15 MB`;
	}
	return files;
}
