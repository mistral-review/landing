<script lang="ts">
	import { links } from '#lib/links.ts';
	import ExternalLink from './ExternalLink.svelte';
	import Icon from './Icon.svelte';
</script>

<section class="data" id="data" aria-labelledby="data-title">
	<div class="wrap data__grid">
		<div class="data__sent">
			<h2 id="data-title">What the model gets to read</h2>
			<p>
				Your worker sends this to the Mistral API, for each review. The figures are ceilings, and
				you can lower them.
			</p>
			<dl class="amounts">
				<div>
					<dt>The request</dt>
					<dd>Title, author, branches and the comment that asked for the review.</dd>
				</div>
				<div>
					<dt>4,000</dt>
					<dd>characters of the pull request description.</dd>
				</div>
				<div>
					<dt>300</dt>
					<dd>changed files, as a diff.</dd>
				</div>
				<div>
					<dt>100</dt>
					<dd>of these files with their current content, 200,000 characters each at most.</dd>
				</div>
				<div>
					<dt>1</dt>
					<dd><code>AGENTS.md</code>, from the root of the base branch.</dd>
				</div>
				<div class="amounts__total">
					<dt>1,000,000</dt>
					<dd>characters in all. The rest is left out, and the summary says so.</dd>
				</div>
			</dl>
		</div>
		<div class="data__yours">
			<h3>What you decide</h3>
			<ul class="ticks">
				<li><Icon name="check" /> Which repositories the App can reach</li>
				<li><Icon name="check" /> Who may ask for a review</li>
				<li><Icon name="check" /> Which model, how much reasoning, how much context</li>
				<li><Icon name="check" /> How much the workspace may spend</li>
				<li>
					<Icon name="check" /> When it stops: suspend the App and no event leaves GitHub
				</li>
			</ul>
			<h3>What Mistral does with it</h3>
			<p>
				Mistral processes this data under the terms of your plan. Check the retention and training
				settings of your organization before the first review. Zero data retention doesn't cover
				preview models, and the default model, Mistral 5 Flash, is one of them today.
			</p>
			<p>
				<ExternalLink
					href={links.mistralDocs.zeroDataRetention}
					label="Zero data retention in the Mistral"
					lastWord="docs"
				/>
			</p>
		</div>
	</div>
</section>

<style>
	.data {
		padding-block: var(--section);
		background: var(--cream);
	}

	.data__grid {
		display: grid;
		gap: 3.5rem;
	}

	.data__sent {
		display: grid;
		gap: 1.25rem;
		align-content: start;
	}

	.amounts {
		margin-top: 1rem;
	}

	.amounts div {
		display: grid;
		gap: 0.25rem 1.5rem;
		padding-block: 1rem;
		border-top: var(--dot) solid var(--ink);
	}

	.amounts dt {
		font: 400 2rem/2.25rem var(--display);
	}

	.amounts .amounts__total {
		margin-inline: -1rem;
		padding-inline: 1rem;
		border-top-color: var(--sun);
		background: var(--sun);
	}

	.data__yours {
		display: grid;
		gap: 1rem;
		align-content: start;
	}

	.data__yours h3 + p,
	.ticks {
		margin-top: -0.25rem;
	}

	.ticks {
		display: grid;
		gap: 0.625rem;
		margin-bottom: 1.5rem;
	}

	.ticks li {
		display: flex;
		gap: 0.5rem;
	}

	@media (min-width: 40rem) {
		.amounts div {
			grid-template-columns: 13rem minmax(0, 1fr);
			align-items: baseline;
		}
	}

	@media (min-width: 60rem) {
		.data__grid {
			grid-template-columns: minmax(0, 1fr) 24rem;
			gap: 6rem;
		}
		.data__yours {
			padding-top: 0.5rem;
		}
	}
</style>
