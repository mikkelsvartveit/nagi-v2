import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Better Auth redirects here after a verification link is opened; on success the
// user is already signed in, so we only render something when the link failed.
export const load: PageServerLoad = ({ url }) => {
	if (!url.searchParams.get('error')) {
		redirect(303, '/home');
	}
};
