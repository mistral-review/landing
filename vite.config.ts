import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { resolveBasePath } from './src/lib/site.ts';

// Two build targets share this configuration (see src/lib/site.ts):
// - default (BASE_PATH unset): the GitHub Pages project site under /landing/,
//   https://mistral-review.github.io/landing/ — the manual fallback;
// - BASE_PATH=/: the production root site, https://mistral-review.com/.
// The same base path applies in dev, preview and tests.
const base = resolveBasePath(process.env.BASE_PATH);

export default defineConfig(({ command }) => ({
	build: {
		// Keep bundled fonts on the same origin under the prerendered CSP.
		assetsInlineLimit: (file) => (/\.woff2?$/i.test(file) ? false : undefined)
	},
	// Inject the base path into app code at build time (read through
	// src/lib/target.ts): `$app/paths` no longer exposes `base` in
	// SvelteKit 3, and the canonical/robots/sitemap URLs must follow the
	// build target.
	define: {
		__SITE_BASE_PATH__: JSON.stringify(base)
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
			...(command === 'build' && {
				csp: {
					mode: 'hash',
					directives: {
						'default-src': ['self'],
						'script-src': ['self'],
						'style-src': ['self', 'unsafe-inline'],
						'img-src': ['self', 'data:'],
						'font-src': ['self'],
						'connect-src': ['self'],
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
}));
