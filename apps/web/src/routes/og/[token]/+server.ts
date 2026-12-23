import type { RequestHandler } from './$types';

import { getDb } from '#lib/server/db/index.ts';
import { getSharedPost } from '#lib/server/nagi.ts';
import { renderShareImage } from '#lib/server/share-image.ts';

// Link preview image for a shared post (see /s/[token]).
export const GET: RequestHandler = async ({ params, locals }) => {
	const post = getSharedPost(getDb(), params.token, locals.user?.id);
	const image = post && (await renderShareImage(post.images));
	if (!image) return new Response('Not found', { status: 404 });
	return new Response(new Uint8Array(image), {
		headers: {
			'Content-Type': 'image/jpeg',
			'Cache-Control': 'private, no-store'
		}
	});
};
