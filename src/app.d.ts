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
}

export {};
