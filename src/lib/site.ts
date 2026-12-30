/**
 * Site targets and absolute-URL helpers.
 *
 * The same source builds two static targets, selected at build time with the
 * BASE_PATH environment variable:
 *
 * - the GitHub Pages project site under `/landing/` (default, manual fallback,
 *   published by `.github/workflows/deploy-pages.yml`);
 * - the production root site `https://mistral-review.com/` (`BASE_PATH=/`),
 *   published by `.github/workflows/deploy-scaleway.yml`.
 *
 * Every absolute URL the site emits (canonical link, Open Graph, robots.txt,
 * sitemap.xml, structured data) derives from these helpers so both targets
 * stay consistent. Each target canonicalizes to itself: the Pages fallback
 * never claims the production domain before it serves the site.
 *
 * This module is pure: it never reads `process.env` itself, so it can be
 * imported from browser code, Vite configuration and Playwright tests alike.
 */

/** Base path of a build target: empty for the root site, `/...` otherwise. */
export type BasePath = '' | `/${string}`;

/** Canonical production origin (root build, `BASE_PATH=/`). */
export const PRODUCTION_ORIGIN = 'https://mistral-review.com';

/** Origin of the GitHub Pages project site (default build, base `/landing`). */
export const PAGES_ORIGIN = 'https://mistral-review.github.io';

/** Base path used when BASE_PATH is unset: the GitHub Pages project site. */
export const DEFAULT_BASE_PATH: BasePath = '/landing';

/** Human-readable site name, used by Open Graph and structured data. */
export const SITE_NAME = 'Mistral Review';

/** Page title, shared by the document title and the social meta tags. */
export const SITE_TITLE = 'Mistral Review | AI Code Reviews for GitHub';

export const SOCIAL_IMAGE_PATH = '/social-card.png';
export const SOCIAL_IMAGE_ALT =
	'Mistral Review: open-source GitHub pull request reviews in your own Mistral workspace';
export const SOCIAL_IMAGE_WIDTH = 1200;
export const SOCIAL_IMAGE_HEIGHT = 630;

/** Meta description, shared by the document and the social meta tags. */
export const SITE_DESCRIPTION =
	'Mention your own bot on a GitHub pull request. A Mistral model reviews the diff from your Mistral workspace, with no server in between.';

/**
 * Resolve the `paths.base` of a build from the BASE_PATH environment variable.
 *
 * - unset: the GitHub Pages project site (`/landing`), unchanged default;
 * - `/` or empty: the production root site (empty base path);
 * - any other value must be an absolute path without a trailing slash.
 */
export function resolveBasePath(raw: string | undefined): BasePath {
	if (raw === undefined) return DEFAULT_BASE_PATH;
	const trimmed = raw.trim();
	if (trimmed === '' || trimmed === '/') return '';
	if (!trimmed.startsWith('/') || trimmed.endsWith('/')) {
		throw new Error(
			`Invalid BASE_PATH "${raw}": expected unset, "/", or an absolute path without a trailing slash (for example "/landing").`
		);
	}
	// Validated above: absolute path, no trailing slash.
	return trimmed as BasePath;
}

/** Origin that serves a build with the given base path. */
export function targetOrigin(base: BasePath): string {
	return base === '' ? PRODUCTION_ORIGIN : PAGES_ORIGIN;
}

/** Absolute canonical URL of the home page for a build target. */
export function canonicalUrl(base: BasePath): string {
	return `${targetOrigin(base)}${base}/`;
}

/** Absolute URL of a site path (leading slash) for a build target. */
export function absoluteUrl(base: BasePath, path: string): string {
	return `${targetOrigin(base)}${base}${path}`;
}
