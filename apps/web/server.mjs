import { server } from './build/index.js';

// SvelteKit checks for cross-site forms before handle runs. Native clients omit
// both Origin and Content-Type on bodyless API calls. Authenticate those by bearer only.
server.prependListener('request', ({ method, url, headers }) => {
	if (
		(method === 'POST' || method === 'DELETE') &&
		url.startsWith('/api/v1/') &&
		headers.origin === undefined &&
		headers['content-type'] === undefined &&
		headers['transfer-encoding'] === undefined &&
		(headers['content-length'] ?? '0') === '0' &&
		/^Bearer \S+$/i.test(headers.authorization)
	) {
		delete headers.cookie;
		headers['content-type'] = 'application/json';
	}
});
