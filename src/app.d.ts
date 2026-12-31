// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}

	// Base path of the current build, injected at build time by the `define`
	// option in vite.config.ts from the BASE_PATH environment variable.
	// App code reads it through src/lib/target.ts. `$app/paths` no longer
	// exposes `base` in SvelteKit 3, hence the explicit injection.
	const __SITE_BASE_PATH__: string;

	// Clarity project ID of the current build (null when analytics is
	// disabled), injected at build time by the `define` option in
	// vite.config.ts from the PUBLIC_CLARITY_PROJECT_ID environment variable.
	// App code reads it through src/lib/analytics.ts.
	const __CLARITY_PROJECT_ID__: string | null;

	// Hostnames allowed to send Clarity analytics, injected at build time
	// by the `define` option in vite.config.ts. Defaults to the production
	// domains; test builds can override via PUBLIC_CLARITY_ALLOWED_HOSTS.
	const __CLARITY_ALLOWED_HOSTS__: string[];
}

export {};
