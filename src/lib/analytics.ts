/**
 * Build-time analytics configuration for Microsoft Clarity.
 *
 * The Clarity project ID is injected at build time by the `define` option in
 * vite.config.ts from the PUBLIC_CLARITY_PROJECT_ID environment variable.
 * This is a PUBLIC identifier (it appears in the page HTML and in every
 * Clarity snippet): it is distinct from the private Data Export API token,
 * which must never appear in this repository.
 *
 * When the ID is missing or empty, analytics is disabled cleanly: no script
 * is loaded, no third-party request is made, and the CSP is not widened.
 * Development and preview traffic never reaches the production project:
 * vite.config.ts only injects the ID for build commands, never for dev, and
 * the clarity service adds a runtime hostname guard (production domains
 * only by default; overridable at build time for tests via
 * PUBLIC_CLARITY_ALLOWED_HOSTS).
 *
 * This module is pure: it never reads `process.env` itself, so it can be
 * imported from browser code, Vite configuration and Playwright tests alike.
 */

/**
 * The Clarity project ID of the current build, or null when analytics is
 * disabled (no PUBLIC_CLARITY_PROJECT_ID at build time, or a dev command).
 * Reads the `__CLARITY_PROJECT_ID__` global declared in src/app.d.ts and
 * injected by the `define` option in vite.config.ts.
 */
export const clarityProjectId: string | null =
	typeof __CLARITY_PROJECT_ID__ !== 'undefined' ? __CLARITY_PROJECT_ID__ : null;

/** Whether the current build loads the Clarity script. */
export const analyticsEnabled = clarityProjectId !== null && clarityProjectId !== '';

/**
 * Hostnames allowed to send analytics, injected at build time. Defaults to
 * the two production domains. Test builds can override this via the
 * PUBLIC_CLARITY_ALLOWED_HOSTS environment variable (comma-separated) to
 * include localhost — production builds never do.
 *
 * Reads the `__CLARITY_ALLOWED_HOSTS__` global declared in src/app.d.ts.
 */
export const clarityAllowedHosts: readonly string[] =
	typeof __CLARITY_ALLOWED_HOSTS__ !== 'undefined' && Array.isArray(__CLARITY_ALLOWED_HOSTS__)
		? __CLARITY_ALLOWED_HOSTS__
		: ['mistral-review.com', 'mistral-review.github.io'];

/**
 * Origin serving the Clarity tag script (script-src). Exact origin only:
 * no wildcard in script-src, per the issue's CSP requirements.
 */
export const CLARITY_SCRIPT_ORIGIN = 'https://www.clarity.ms';

/**
 * Origins Clarity sends collected data to (connect-src). Microsoft documents
 * `https://*.clarity.ms` to cover the load-balanced letter hosts
 * (a.clarity.ms through z.clarity.ms) plus www and c. The wildcard is
 * connections-only: script-src stays exact. `c.bing.com` is omitted because
 * ad storage is denied (ConsentV2 default).
 *
 * Reference: https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-csp
 */
export const CLARITY_CONNECT_ORIGINS = ['https://www.clarity.ms', 'https://*.clarity.ms'] as const;

/**
 * Origins Clarity loads session-recording images from (img-src). Same
 * wildcard as connect-src: the letter hosts serve both collect endpoints
 * and recording images.
 */
export const CLARITY_IMAGE_ORIGINS = ['https://www.clarity.ms', 'https://*.clarity.ms'] as const;
