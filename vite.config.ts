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
	// Microsoft Clarity is enabled by the maintainer at build time through
	// the PUBLIC_CLARITY_PROJECT_ID environment variable (a public identifier,
	// never the private Data Export API token). It is injected only for build
	// commands: dev and preview traffic never reaches the production project.
	// When the ID is missing, analytics is disabled cleanly — no script, no
	// third-party request, and the CSP keeps its strict default (see
	// src/lib/analytics.ts).
	const clarityProjectId =
		command === 'build' ? (process.env.PUBLIC_CLARITY_PROJECT_ID?.trim() ?? '') : '';

	// Validate the project ID format at build time. Clarity project IDs are
	// alphanumeric. The ID is inserted into a data- attribute in
	// +layout.svelte without HTML escaping, so a malformed value could break
	// out of the attribute. Fail the build on any non-alphanumeric character.
	if (clarityProjectId !== '' && !/^[a-zA-Z0-9]+$/.test(clarityProjectId)) {
		throw new Error(
			`Invalid PUBLIC_CLARITY_PROJECT_ID: expected alphanumeric only, got "${clarityProjectId}". ` +
				'Clarity project IDs contain only letters and digits.'
		);
	}
	const analyticsEnabled = clarityProjectId !== '';

	// Hostname guard: which hosts may send analytics. Defaults to the two
	// production domains. Test builds override via PUBLIC_CLARITY_ALLOWED_HOSTS
	// (comma-separated) to include localhost — production builds never do.
	// This prevents `pnpm preview` of an enabled build on localhost from
	// sending data to the production Clarity project.
	const clarityAllowedHosts = (
		process.env.PUBLIC_CLARITY_ALLOWED_HOSTS?.trim() ||
		'mistral-review.com,mistral-review.github.io'
	)
		.split(',')
		.map((h) => h.trim())
		.filter(Boolean);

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
			__CLARITY_PROJECT_ID__: JSON.stringify(analyticsEnabled ? clarityProjectId : null),
			__CLARITY_ALLOWED_HOSTS__: JSON.stringify(clarityAllowedHosts)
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
				// When Clarity is enabled, only the documented Clarity origins are added:
				// script-src stays exact (www.clarity.ms, no wildcard); connect-src and
				// img-src use https://*.clarity.ms to cover the load-balanced letter
				// hosts (Microsoft documented pattern). No unsafe-eval, no unrelated
				// directive weakened. When disabled, the CSP is unchanged.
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
								'self' | 'data:' | 'https://www.clarity.ms' | 'https://*.clarity.ms'
							)[],
							'font-src': ['self'],
							'connect-src': ['self', ...(analyticsEnabled ? CLARITY_CONNECT_ORIGINS : [])] as (
								'self' | 'https://www.clarity.ms' | 'https://*.clarity.ms'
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
