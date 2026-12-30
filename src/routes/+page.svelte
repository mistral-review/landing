<script lang="ts">
	import Cost from '#lib/components/Cost.svelte';
	import DataSheet from '#lib/components/DataSheet.svelte';
	import Example from '#lib/components/Example.svelte';
	import Faq from '#lib/components/Faq.svelte';
	import Hero from '#lib/components/Hero.svelte';
	import Path from '#lib/components/Path.svelte';
	import ReleaseStrip from '#lib/components/ReleaseStrip.svelte';
	import SecurityMode from '#lib/components/SecurityMode.svelte';
	import Setup from '#lib/components/Setup.svelte';
	import SiteFooter from '#lib/components/SiteFooter.svelte';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import Verdicts from '#lib/components/Verdicts.svelte';
</script>

<svelte:head>
	<title>Mistral Review: pull request reviews from your own Mistral workspace</title>
</svelte:head>

<a class="skip-link" href="#main">Skip to content</a>
<ReleaseStrip />
<SiteHeader />

<main id="main" tabindex="-1">
	<Hero />
	<Example />
	<SecurityMode />
	<Verdicts />
	<Path />
	<DataSheet />
	<Setup />
	<Cost />
	<Faq />
</main>

<SiteFooter />
