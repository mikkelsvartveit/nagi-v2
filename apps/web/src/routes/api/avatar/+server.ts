import type { RequestHandler } from './$types';

import { getDb } from '#lib/server/db/index.ts';
import { deleteMedia, saveAvatar } from '#lib/server/media.ts';
import { setAvatar } from '#lib/server/nagi.ts';
import { badRequest, getImageFiles, requireRequestUserId } from '#lib/server/uploads.ts';

export const POST: RequestHandler = async ({ request }) => {
	const userId = await requireRequestUserId(request);
	if (!userId) return badRequest('You must be signed in', 401);

	const form = await request.formData().catch(() => null);
	if (!form) return badRequest('Invalid form data');
	const files = getImageFiles(form, 'avatar');
	if (typeof files === 'string') return badRequest(files);
	if (files.length !== 1) return badRequest('Choose one image');

	let key: string;
	try {
		key = await saveAvatar(Buffer.from(await files[0].arrayBuffer()));
	} catch {
		return badRequest("The image couldn't be processed. Try a JPEG or PNG.");
	}
	const previous = setAvatar(getDb(), userId, key);
	if (previous) await deleteMedia([previous]);
	return Response.json({ image: key });
};
