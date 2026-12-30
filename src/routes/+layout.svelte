<script lang="ts">
	import logo from '#lib/assets/art/logo.svg';
	import IconSprite from '#lib/components/IconSprite.svelte';
	import type { LayoutProps } from './$types';
	import '../app.css';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" type="image/svg+xml" href={logo} />
</svelte:head>

<IconSprite />
{@render children()}
