<script lang="ts">
	import { links } from '#lib/links.ts';
</script>

<article class="review-card frame" aria-labelledby="review-card-title">
	<header class="review-card__header">
		<h2 id="review-card-title">Mistral Code Review</h2>
		<code>88041d0</code>
	</header>
	<p class="review-card__verdict"><strong>CHANGES REQUESTED</strong> <span>4 findings</span></p>
	<div class="review-card__finding">
		<p class="review-card__file"><code>test_workflow.py</code>, line 290</p>
		<p class="review-card__title">
			<b class="priority">P2</b> Do not retry ambiguous workflow starts without an execution ID
		</p>
		<p>
			A timeout or connection failure can happen after Mistral accepted the start; the next attempt
			can then create a second execution <span class="cut">[…]</span>
		</p>
	</div>
	<p class="review-card__source">
		From a <a href={links.demoGeneralSummary}>real review</a> on a public pull request, 29 December 2026.
	</p>
</article>

<style>
	.review-card {
		--dot: var(--px);
		position: relative;
		display: grid;
		gap: 0.75rem;
		max-width: 26rem;
		padding: 0.75rem 1rem 1rem;
		font-size: 1rem;
		line-height: 1.4;
	}

	/* Two hooks between the mast and the card. */
	.review-card::before {
		content: '';
		position: absolute;
		top: calc(4 * var(--px));
		bottom: calc(4 * var(--px));
		left: calc(-5 * var(--px));
		width: calc(3 * var(--px));
		border-block: var(--px) solid var(--ink);
	}

	.review-card__header {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.25rem 1rem;
	}

	.review-card h2 {
		font: 700 1.125rem/1.4 var(--body);
	}

	.review-card__verdict {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.25rem 1rem;
		margin-inline: -1rem;
		padding: 0.5rem 1rem;
		background: var(--red);
		color: #fff;
		font-size: 1.125rem;
	}

	.review-card__finding {
		display: grid;
		gap: 0.375rem;
	}

	.review-card__title {
		font-weight: 700;
	}

	.review-card__source {
		padding-top: 0.75rem;
		border-top: 2px solid var(--sand);
	}
</style>
