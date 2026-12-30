<script lang="ts">
	interface Props {
		/** Symbol id in the sprite rendered by IconSprite.svelte. */
		name: 'copy' | 'check' | 'external' | 'menu' | 'close' | 'brush' | 'fog';
	}

	let { name }: Props = $props();
</script>

<svg class="icon" aria-hidden="true"><use href="#{name}"></use></svg>
