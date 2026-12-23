import { BETTER_AUTH_URL, ORIGIN } from '$app/env/private';
import type { PageServerLoad } from './$types';

import { getDb } from '#lib/server/db/index.ts';
import { getSharedPost } from '#lib/server/nagi.ts';

export const load: PageServerLoad = ({ params, url, setHeaders, locals }) => {
	const post = getSharedPost(getDb(), params.token, locals.user?.id);
	if (!post) {
		setHeaders({ 'x-robots-tag': 'noindex' });
		return { post: null, origin: BETTER_AUTH_URL || ORIGIN || url.origin, token: params.token };
	}
	return {
		post,
		origin: (BETTER_AUTH_URL || ORIGIN || url.origin).replace(/\/$/, ''),
		token: params.token
	};
};
