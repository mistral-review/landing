<script lang="ts">
	import { onMount } from 'svelte';
	import logo from '#lib/assets/art/logo.svg';
	import { analyticsEnabled, clarityAllowedHosts, clarityProjectId } from '#lib/analytics.ts';
	import IconSprite from '#lib/components/IconSprite.svelte';
	import { links } from '#lib/links.ts';
	import { preserveUtmParameters } from '#lib/services/clarity.service.ts';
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

	// Preserve UTM parameters (source, medium, campaign, content) as Clarity
	// session tags so social posts can be correlated with aggregated visits.
	// Runs once on mount, only when analytics is enabled; the service is a
	// no-op otherwise (disabled build, blocked vendor script, no JavaScript).
	onMount(() => {
		preserveUtmParameters(window.location.search);
	});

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
	{#if analyticsEnabled && clarityProjectId}
		<!-- Microsoft Clarity, enabled by the maintainer at build time
		     (PUBLIC_CLARITY_PROJECT_ID). Two same-origin classic scripts, in
		     document order:
		     1. clarity-consent.js — sets up the window.clarity queue stub and
		        the ConsentV2 default-denied call. Runs on every host; it makes
		        no network request.
		     2. clarity-loader.js — the RUNTIME loader. It checks
		        location.hostname against the allowed-host list BEFORE
		        inserting the vendor tag. On a disallowed host (localhost,
		        preview) it exits silently: zero vendor requests. The vendor
		        tag URL never appears in the static HTML.
		     Confirmed model (issue #13): cookieless denied mode. On allowed
		     production hosts, Clarity loads every visit with analytics and
		     advertising cookies denied by default. No visitor banner or
		     explicit opt-in is implied. When analytics is disabled (no
		     project ID) neither script is emitted. -->
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- Static same-origin script tag; basePath is build-time injected. -->
		{@html `<script src="${basePath}/clarity-consent.js"></script>`}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- Same-origin loader; project ID is validated alphanumeric at build time (vite.config.ts) and allowed hosts are maintainer-controlled build-time values — both safe for raw attribute insertion. -->
		{@html `<script src="${basePath}/clarity-loader.js" data-project-id="${clarityProjectId}" data-allowed-hosts="${clarityAllowedHosts.join(',')}"></script>`}
	{/if}
</svelte:head>

<IconSprite />
{@render children()}
