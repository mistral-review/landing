import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import {
	CLARITY_CONNECT_ORIGINS,
	CLARITY_IMAGE_ORIGINS,
	CLARITY_SCRIPT_ORIGIN
} from './src/lib/analytics.ts';
import { resolveBasePath } from './src/lib/site.ts';

// Two build targets share this configuration (see src/lib/site.ts):
// - default (BASE_PATH unset): the GitHub Pages project site under /landing/,
//   https://mistral-review.github.io/landing/ — the manual fallback;
// - BASE_PATH=/: the production root site, https://mistral-review.com/.
// The same base path applies in dev, preview and tests.
const base = resolveBasePath(process.env.BASE_PATH);

export default defineConfig(({ command }) => {
	// Microsoft Clarity is opt-in at build time through the
	// PUBLIC_CLARITY_PROJECT_ID environment variable (a public identifier,
	// never the private Data Export API token). It is injected only for build
	// commands: dev and preview traffic never reaches the production project.
	// When the ID is missing, analytics is disabled cleanly — no script, no
	// third-party request, and the CSP keeps its strict default (see
	// src/lib/analytics.ts).
	const clarityProjectId =
		command === 'build' ? (process.env.PUBLIC_CLARITY_PROJECT_ID?.trim() ?? '') : '';
	const analyticsEnabled = clarityProjectId !== '';

	return {
		build: {
			// Keep bundled fonts on the same origin under the prerendered CSP.
			assetsInlineLimit: (file) => (/\.woff2?$/i.test(file) ? false : undefined)
		},
		// Inject the base path into app code at build time (read through
		// src/lib/target.ts): `$app/paths` no longer exposes `base` in
		// SvelteKit 3, and the canonical/robots/sitemap URLs must follow the
		// build target. The Clarity project ID follows the same pattern (read
		// through src/lib/analytics.ts).
		define: {
			__SITE_BASE_PATH__: JSON.stringify(base),
			__CLARITY_PROJECT_ID__: JSON.stringify(analyticsEnabled ? clarityProjectId : null)
		},
		plugins: [
			sveltekit({
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				// Fully static output, prerendered at build time into `build/`.
				adapter: adapter({
					pages: 'build',
					assets: 'build',
					fallback: undefined,
					precompress: false,
					strict: true
				}),
				// Static hosting cannot set response headers here. Kit emits a hash-based
				// CSP meta tag for prerendered pages. Leave dev/HMR unrestricted.
				// When Clarity is enabled, only the documented Clarity origins are added
				// (script, connect and image) — no wildcard, no unsafe-eval, and no
				// unrelated directive is weakened. When disabled, the CSP is unchanged.
				...(command === 'build' && {
					csp: {
						mode: 'hash',
						directives: {
							'default-src': ['self'],
							'script-src': ['self', ...(analyticsEnabled ? [CLARITY_SCRIPT_ORIGIN] : [])] as (
								'self' | 'https://www.clarity.ms'
							)[],
							'style-src': ['self', 'unsafe-inline'],
							'img-src': ['self', 'data:', ...(analyticsEnabled ? CLARITY_IMAGE_ORIGINS : [])] as (
								'self' | 'data:' | 'https://www.clarity.ms' | 'https://c.clarity.ms'
							)[],
							'font-src': ['self'],
							'connect-src': ['self', ...(analyticsEnabled ? CLARITY_CONNECT_ORIGINS : [])] as (
								'self' | 'https://www.clarity.ms' | 'https://c.clarity.ms'
							)[],
							'object-src': ['none'],
							'base-uri': ['none'],
							'form-action': ['none'],
							'frame-src': ['none']
						}
					}
				}),
				paths: {
					base
				}
			})
		]
	};
});
