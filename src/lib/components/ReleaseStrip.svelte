<script lang="ts">
	import cone from '#lib/assets/art/cone.svg';
	import { links, released } from '#lib/links.ts';
</script>

{#if !released}
	<aside class="strip" aria-label="Release status">
		<div class="wrap strip__inner">
			<img class="strip__cone" src={cone} alt="" width="24" height="24" />
			<p>
				No release yet: setup needs the CLI binary and the worker release, and neither is published. <a
					href={links.cliReleases}
				>
					Follow CLI releases
				</a>
			</p>
		</div>
	</aside>
{/if}

<style>
	.strip {
		background: var(--sun);
		font-size: 1rem;
		line-height: 1.4;
	}

	.strip__inner {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding-block: 0.625rem;
	}

	.strip__cone {
		flex: none;
	}
</style>
