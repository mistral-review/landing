<script lang="ts">
	import verdictChanges from '#lib/assets/art/verdict-changes.svg';
	import verdictInconclusive from '#lib/assets/art/verdict-inconclusive.svg';
	import verdictOk from '#lib/assets/art/verdict-ok.svg';
	import Limits from './Limits.svelte';
</script>

<section class="verdicts" id="verdicts" aria-labelledby="verdicts-title">
	<div class="wrap">
		<div class="section-head">
			<h2 id="verdicts-title">Three verdicts, read like a windsock</h2>
			<p>A verdict is a comment. It never approves, blocks or merges a pull request.</p>
		</div>
		<ul class="verdicts__list">
			<li>
				<img src={verdictChanges} alt="" width="240" height="224" />
				<div>
					<h3>Changes requested</h3>
					<p>The wind is up. At least one finding deserves an answer before you merge.</p>
				</div>
			</li>
			<li>
				<img src={verdictOk} alt="" width="240" height="224" />
				<div>
					<h3>OK</h3>
					<p>All quiet. Nothing to report in the part of the change it has read.</p>
				</div>
			</li>
			<li>
				<img src={verdictInconclusive} alt="" width="240" height="224" />
				<div>
					<h3>Inconclusive</h3>
					<p>Fog. Too much was missing to judge. The coverage line says what.</p>
				</div>
			</li>
		</ul>
	</div>

	<Limits />
</section>

<style>
	.verdicts {
		padding-block: var(--section);
	}

	.verdicts__list {
		display: grid;
		gap: 2rem;
		margin-top: 3rem;
	}

	.verdicts__list li {
		display: grid;
		grid-template-columns: 7.5rem minmax(0, 1fr);
		gap: 1.25rem;
		align-items: center;
	}

	.verdicts__list img {
		width: 7.5rem;
		height: auto;
	}

	.verdicts__list h3 {
		font: 400 2rem/2.25rem var(--display);
	}

	@media (max-width: 23.99rem) {
		.verdicts__list li {
			grid-template-columns: none;
		}
	}

	@media (min-width: 60rem) {
		.verdicts__list {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0;
			margin-top: 2.5rem;
		}
		.verdicts__list li {
			grid-template-columns: none;
			gap: 0;
			align-items: start;
			align-content: start;
		}
		/* One field of wheat runs under the three masts. */
		.verdicts__list li::after {
			content: '';
			grid-row: 2;
			height: 16px;
			margin-top: -16px;
			background: var(--sun);
		}
		.verdicts__list img {
			width: 15rem;
		}
		.verdicts__list div {
			display: grid;
			gap: 0.5rem;
			padding: 1.5rem 3rem 0 0;
		}
	}
</style>
