<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** Content of the comment header (author, time, bot tag, file). */
		header: Snippet;
		/** Body of the comment: diff excerpts and text. */
		children: Snippet;
		/** Dashed frame: the comment is invented for the page, not real. */
		dashed?: boolean;
	}

	let { header, children, dashed = false }: Props = $props();
</script>

<article class={['comment', 'frame', { 'frame--dashed': dashed }]}>
	<header class="comment__header">{@render header()}</header>
	{@render children()}
</article>

<style>
	.comment {
		min-width: 0;
		font-size: 1.0625rem;
		line-height: 1.5;
	}

	.comment__header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
		padding: 0.5rem 1rem;
		background: var(--sand);
		font-size: 1rem;
		line-height: 1.5;
	}
</style>
