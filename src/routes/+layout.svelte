<script lang="ts">
	import logo from '#lib/assets/art/logo.svg';
	import IconSprite from '#lib/components/IconSprite.svelte';
	import { absoluteUrl, canonicalUrl, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from '#lib/site.ts';
	import { basePath } from '#lib/target.ts';
	import type { LayoutProps } from './$types';
	import '../app.css';

	let { children }: LayoutProps = $props();

	// Every absolute URL follows the build target: the Pages fallback
	// canonicalizes to mistral-review.github.io/landing/, the production root
	// build to mistral-review.com/ (see src/lib/site.ts).
	const canonical = canonicalUrl(basePath);
	const structuredData = JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'WebSite',
		name: SITE_NAME,
		url: canonical,
		description: SITE_DESCRIPTION,
		inLanguage: 'en'
	});
</script>

<svelte:head>
	<link rel="icon" type="image/svg+xml" href={logo} />
	<meta name="description" content={SITE_DESCRIPTION} />
	<link rel="canonical" href={canonical} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:title" content={SITE_TITLE} />
	<meta property="og:description" content={SITE_DESCRIPTION} />
	<meta property="og:url" content={canonical} />
	<meta property="og:locale" content="en_US" />
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content={SITE_TITLE} />
	<meta name="twitter:description" content={SITE_DESCRIPTION} />
	<link rel="sitemap" type="application/xml" href={absoluteUrl(basePath, '/sitemap.xml')} />
	{@html `<script type="application/ld+json">${structuredData}</script>`}
</svelte:head>

<IconSprite />
{@render children()}
