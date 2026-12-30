<script lang="ts">
	import { links } from '#lib/links.ts';
	import ExternalLink from './ExternalLink.svelte';
</script>

<section class="cost" id="cost" aria-labelledby="cost-title">
	<div class="wrap">
		<div class="section-head">
			<h2 id="cost-title">Mistral bills you, by usage</h2>
			<p>
				Three things move the bill of your workspace. The bars show the default settings: two of the
				three start at the maximum.
			</p>
		</div>
		<ul class="gauges">
			<li>
				<div class="gauge" aria-hidden="true">
					<i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i>
				</div>
				<h3>Model and effort</h3>
				<p>
					<code>mistral-5-flash</code> with <code>max</code> effort. Less effort costs less and answers
					faster.
				</p>
			</li>
			<li>
				<div class="gauge" aria-hidden="true">
					<i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i>
				</div>
				<h3>Size of the pull request</h3>
				<p>Up to 1,000,000 characters read per review. You can lower every limit during setup.</p>
			</li>
			<li>
				<div class="gauge" aria-hidden="true">
					<i class="on"></i><i></i><i></i><i></i><i></i>
				</div>
				<h3>How often it runs</h3>
				<p>
					Only when you mention it. Automatic reviews on every push are off until you accept their
					cost.
				</p>
			</li>
		</ul>
		<div class="toll">
			<p class="toll__price">$0.10</p>
			<div>
				<h3>per workflow execution, announced for 1 February 2027</h3>
				<p>
					Mistral bills this on top of the model usage, which is billed separately. Each event your
					App receives starts an execution, even a comment that doesn't mention the bot. A
					repository with 300 comments a month costs at least $30 before any review, so install the
					App only where you use it.
				</p>
				<p>
					Your plan may include credits that cover part of this before any overage is billed. Check
					the pricing page for the terms of your plan.
				</p>
				<p>
					<ExternalLink
						href={links.mistralDocs.studioPricing}
						label="Studio pricing in the Mistral"
						lastWord="docs"
					/>
					<span class="checked">Checked on 30 December 2026.</span>
				</p>
			</div>
		</div>
		<p class="cost__limit">
			<b>Set a spending limit first.</b> Mistral lets you cap a workspace. Do it before the first
			review.
			<ExternalLink
				href={links.mistralDocs.spendingLimits}
				label="Spending limits in the Mistral"
				lastWord="docs"
			/>
		</p>
	</div>
</section>

<style>
	.cost {
		--focus: var(--sun);
		padding-block: var(--section);
		background: var(--crimson);
		color: #fff;
	}

	.gauges {
		display: grid;
		gap: 2.5rem;
		margin-top: 3rem;
	}

	.gauges li {
		display: grid;
		gap: 0.5rem;
		align-content: start;
	}

	.gauge {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 4px;
		max-width: 20rem;
		height: 40px;
		margin-bottom: 0.5rem;
	}

	.gauge i {
		background: var(--crimson-shade);
	}

	.gauge .on {
		background: var(--sun);
	}

	.toll {
		display: grid;
		gap: 1rem 3rem;
		margin-top: 4rem;
		padding: 1.5rem;
		background: var(--crimson-shade);
	}

	.toll > div {
		display: grid;
		gap: 0.75rem;
	}

	.toll__price {
		font: 400 4rem/4rem var(--display);
		color: var(--sun);
	}

	.cost__limit {
		max-width: 46rem;
		margin-top: 2.5rem;
	}

	@media (min-width: 60rem) {
		.gauges {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 3rem;
		}
		.toll {
			grid-template-columns: 17rem minmax(0, 1fr);
			padding: 2.5rem 3rem;
		}
	}
</style>
