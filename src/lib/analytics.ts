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
 * vite.config.ts only injects the ID for build commands, never for dev.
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

/** Origin serving the Clarity tag script (script-src). */
export const CLARITY_SCRIPT_ORIGIN = 'https://www.clarity.ms';

/**
 * Origins Clarity sends collected data to (connect-src). `c.clarity.ms` is
 * the collect endpoint; `www.clarity.ms` is the tag and fallback endpoint.
 */
export const CLARITY_CONNECT_ORIGINS = ['https://www.clarity.ms', 'https://c.clarity.ms'] as const;

/**
 * Origins Clarity loads session-recording images from (img-src). Kept
 * identical to the connect origins: both are documented Clarity endpoints.
 */
export const CLARITY_IMAGE_ORIGINS = ['https://www.clarity.ms', 'https://c.clarity.ms'] as const;

/**
 * The inline consent bootstrap served from `static/clarity-consent.js`.
 * Re-exported here so the Vite config (CSP) and the layout (loader) share
 * one source of truth for the consent default.
 */
export const CLARITY_CONSENT_DEFAULT = {
	ad_Storage: 'denied',
	analytics_Storage: 'denied'
} as const;
