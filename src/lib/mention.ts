/**
 * Turns a GitHub App name into its bot handle, the way GitHub does:
 * lowercase, accents folded, runs of other characters replaced by dashes.
 *
 * Pure function: the app name typed by the visitor never leaves the page
 * (no storage, no URL, no request).
 */
export function botHandle(name: string): string {
	const slug = name
		.normalize('NFD')
		.toLowerCase()
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return slug || 'your-bot';
}
