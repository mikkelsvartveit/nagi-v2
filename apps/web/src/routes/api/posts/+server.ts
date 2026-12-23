import type { RequestHandler } from './$types';
import { BETTER_AUTH_URL, ORIGIN } from '$app/env/private';

import { getDb } from '#lib/server/db/index.ts';
import { checkImage } from '#lib/server/image-filter.ts';
import { MAX_POST_IMAGES, deleteMedia, savePostImage } from '#lib/server/media.ts';
import { LIMITS, UserError, createPost, parseText } from '#lib/server/nagi.ts';
import { emailFollowersAboutPost } from '#lib/server/post-email.ts';
import {
	badRequest,
	getImageFiles,
	readUpload,
	requireRequestUserId
} from '#lib/server/uploads.ts';
import type { PostImage } from '#lib/types.ts';

// Multipart endpoint (rather than a remote function) so the client can report upload progress.
export const POST: RequestHandler = async ({ request }) => {
	const userId = await requireRequestUserId(request);
	if (!userId) return badRequest('You must be signed in', 401);

	const form = await readUpload(request);
	if (form instanceof Response) return form;
	const files = getImageFiles(form, 'images');
	if (typeof files === 'string') return badRequest(files);
	if (files.length === 0) return badRequest('At least one image is required');
	if (files.length > MAX_POST_IMAGES)
		return badRequest(`Maximum ${MAX_POST_IMAGES} images allowed`);

	let caption: string;
	let location: string;
	try {
		caption = parseText(form.get('caption'), LIMITS.caption, 'Caption');
		location = parseText(form.get('location'), LIMITS.location, 'Location');
	} catch (err) {
		if (err instanceof UserError) return badRequest(err.message);
		throw err;
	}

	const images: PostImage[] = [];
	try {
		for (const file of files) {
			const data = Buffer.from(await file.arrayBuffer());
			await checkImage(data);
			images.push(await savePostImage(data));
		}
	} catch (error) {
		await deleteMedia(images.map((i) => i.key));
		if (error instanceof UserError) return badRequest(error.message);
		console.error('Photo processing failed', error);
		return badRequest("One of the images couldn't be processed. Try a JPEG or PNG.");
	}

	const db = getDb();
	const id = createPost(db, userId, { images, caption, location });
	// Not awaited so the uploader doesn't wait on email delivery.
	const origin = BETTER_AUTH_URL || ORIGIN || new URL(request.url).origin;
	void emailFollowersAboutPost(db, origin, userId, { id, images, caption, location }).catch((err) =>
		console.error('[email] new post notification failed:', err)
	);
	return Response.json({ id });
};
