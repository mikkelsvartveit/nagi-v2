import type { RequestHandler } from './$types';

import { getDb } from '#lib/server/db/index.ts';
import { deleteMedia, saveAvatar } from '#lib/server/media.ts';
import { setAvatar, UserError } from '#lib/server/nagi.ts';
import { checkImage } from '#lib/server/image-filter.ts';
import {
	badRequest,
	getImageFiles,
	readUpload,
	requireRequestUserId
} from '#lib/server/uploads.ts';

export const POST: RequestHandler = async ({ request }) => {
	const userId = await requireRequestUserId(request);
	if (!userId) return badRequest('You must be signed in', 401);

	const form = await readUpload(request);
	if (form instanceof Response) return form;
	const files = getImageFiles(form, 'avatar');
	if (typeof files === 'string') return badRequest(files);
	if (files.length !== 1) return badRequest('Choose one image');

	let key: string;
	try {
		const data = Buffer.from(await files[0].arrayBuffer());
		await checkImage(data);
		key = await saveAvatar(data);
	} catch (error) {
		if (error instanceof UserError) return badRequest(error.message);
		console.error('Avatar processing failed', error);
		return badRequest("The image couldn't be processed. Try a JPEG or PNG.");
	}
	const previous = setAvatar(getDb(), userId, key);
	if (previous) await deleteMedia([previous]);
	return Response.json({ image: key });
};
