import type { RequestHandler } from './$types';

import { readMedia } from '#lib/server/media.ts';

// Media keys are random and never reused, so files can be cached forever.
export const GET: RequestHandler = async ({ params }) => {
	const file = await readMedia(params.path ?? '');
	if (!file) return new Response('Not found', { status: 404 });
	return new Response(new Uint8Array(file), {
		headers: {
			'Content-Type': 'image/webp',
			'Cache-Control': 'public, max-age=31536000, immutable'
		}
	});
};
