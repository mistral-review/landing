import { canonicalUrl } from '#lib/site.ts';
import { basePath } from '#lib/target.ts';
import type { RequestHandler } from './$types';

// Prerendered into build/sitemap.xml for both targets. The single page of the
// site is listed with its target-aware canonical URL (see src/lib/site.ts).
export const prerender = true;

export const GET: RequestHandler = () => {
	const body = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		'\t<url>',
		`\t\t<loc>${canonicalUrl(basePath)}</loc>`,
		'\t</url>',
		'</urlset>',
		''
	].join('\n');
	return new Response(body, {
		headers: { 'Content-Type': 'application/xml; charset=utf-8' }
	});
};
