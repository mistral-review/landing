import { absoluteUrl } from '#lib/site.ts';
import { basePath } from '#lib/target.ts';
import type { RequestHandler } from './$types';

// Prerendered into build/robots.txt for both targets. The sitemap URL is
// absolute and follows the build target (see src/lib/site.ts).
export const prerender = true;

export const GET: RequestHandler = () => {
	const body = [
		'# allow crawling everything by default',
		'User-agent: *',
		'Disallow:',
		'',
		`Sitemap: ${absoluteUrl(basePath, '/sitemap.xml')}`,
		''
	].join('\n');
	return new Response(body, {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' }
	});
};
