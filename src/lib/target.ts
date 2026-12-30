import type { BasePath } from '#lib/site.ts';

/**
 * The base path of the current build (`''` for the production root site,
 * `/landing` for the GitHub Pages project site).
 *
 * Injected at build time by the `define` option in vite.config.ts from the
 * BASE_PATH environment variable — `$app/paths` no longer exposes `base` in
 * SvelteKit 3. Only import this module from app code (components, routes,
 * endpoints): the raw identifier does not exist outside the Vite build, so
 * Node-side code (tests, scripts) must call `resolveBasePath` from
 * src/lib/site.ts instead.
 */
export const basePath = __SITE_BASE_PATH__ as BasePath;
