<script lang="ts">
	import Icon from './Icon.svelte';

	interface Props {
		href: string;
		/** Link text before the last word. */
		label: string;
		/** Last word, kept on the same line as the external mark. */
		lastWord: string;
	}

	let { href, label, lastWord }: Props = $props();
</script>

<a class="link-out" {href}>
	{label} <span class="nowrap">{lastWord}<Icon name="external" /></span>
</a>
