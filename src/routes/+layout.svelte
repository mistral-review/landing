<script lang="ts">
	import logo from '#lib/assets/art/logo.svg';
	import IconSprite from '#lib/components/IconSprite.svelte';
	import { links } from '#lib/links.ts';
	import {
		absoluteUrl,
		canonicalUrl,
		PRODUCTION_ORIGIN,
		SITE_DESCRIPTION,
		SITE_NAME,
		SITE_TITLE,
		SOCIAL_IMAGE_PATH,
		SOCIAL_IMAGE_ALT,
		SOCIAL_IMAGE_WIDTH,
		SOCIAL_IMAGE_HEIGHT
	} from '#lib/site.ts';
	import { basePath } from '#lib/target.ts';
	import type { LayoutProps } from './$types';
	import '../app.css';

	let { children }: LayoutProps = $props();

	// Every absolute URL follows the build target: the Pages fallback
	// canonicalizes to mistral-review.github.io/landing/, the production root
	// build to mistral-review.com/ (see src/lib/site.ts).
	const canonical = canonicalUrl(basePath);
	const socialImage = absoluteUrl(basePath, SOCIAL_IMAGE_PATH);
	const organizationId = `${PRODUCTION_ORIGIN}/#organization`;
	const structuredData = JSON.stringify({
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'Organization',
				'@id': organizationId,
				name: SITE_NAME,
				url: `${PRODUCTION_ORIGIN}/`,
				sameAs: [links.org, ...Object.values(links.social)],
				logo: absoluteUrl(basePath, '/project-logo.png')
			},
			{
				'@type': 'WebSite',
				'@id': `${canonical}#website`,
				name: SITE_NAME,
				url: canonical,
				description: SITE_DESCRIPTION,
				inLanguage: 'en',
				publisher: { '@id': organizationId }
			}
		]
	}).replaceAll('<', '\\u003c');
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
	<meta property="og:image" content={socialImage} />
	<meta property="og:image:type" content="image/png" />
	<meta property="og:image:width" content={String(SOCIAL_IMAGE_WIDTH)} />
	<meta property="og:image:height" content={String(SOCIAL_IMAGE_HEIGHT)} />
	<meta property="og:image:alt" content={SOCIAL_IMAGE_ALT} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:site" content="@mistralreview" />
	<meta name="twitter:creator" content="@mistralreview" />
	<meta name="twitter:image" content={socialImage} />
	<meta name="twitter:image:alt" content={SOCIAL_IMAGE_ALT} />
	<meta name="twitter:title" content={SITE_TITLE} />
	<meta name="twitter:description" content={SITE_DESCRIPTION} />
	<link rel="sitemap" type="application/xml" href={absoluteUrl(basePath, '/sitemap.xml')} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- Static JSON-LD; structuredData escapes "<" so it cannot close the script tag. -->
	{@html `<script type="application/ld+json">${structuredData}</script>`}
</svelte:head>

<IconSprite />
{@render children()}
