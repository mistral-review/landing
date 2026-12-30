<script lang="ts">
	import board from '#lib/assets/art/board.svg';
	import hopApp from '#lib/assets/art/hop-app.svg';
	import hopComment from '#lib/assets/art/hop-comment.svg';
	import hopMention from '#lib/assets/art/hop-mention.svg';
	import hopWebhook from '#lib/assets/art/hop-webhook.svg';
	import hopWorker from '#lib/assets/art/hop-worker.svg';
	import laptop from '#lib/assets/art/laptop.svg';
	import mailbox from '#lib/assets/art/mailbox.svg';
</script>

<section class="path" id="path" aria-labelledby="path-title">
	<div class="wrap">
		<div class="section-head">
			<h2 id="path-title">Every stop on the way belongs to you</h2>
			<p>
				From the comment that asks to the comment that answers, a review goes through your GitHub
				account and your Mistral workspace. Nowhere else.
			</p>
		</div>

		<div class="sock">
			<div class="sock__zones" aria-hidden="true">
				<span>GitHub</span><span>Your Mistral workspace</span><span>GitHub</span>
			</div>
			<ol class="sock__bands">
				<li style="--i:0">
					<img src={hopMention} alt="" width="88" height="64" />
					<h3>Your pull request</h3>
					<p class="sock__where">On GitHub</p>
					<p>Someone you allow mentions the bot.</p>
				</li>
				<li style="--i:1">
					<img src={hopApp} alt="" width="88" height="76" />
					<h3>Your private GitHub App</h3>
					<p class="sock__where">On GitHub</p>
					<p>GitHub signs the event and sends it to your workspace.</p>
				</li>
				<li style="--i:2">
					<img src={hopWebhook} alt="" width="88" height="56" />
					<h3>Your webhook and trigger</h3>
					<p class="sock__where">In your Mistral workspace</p>
					<p>Mistral checks the signature and starts a run.</p>
				</li>
				<li style="--i:3">
					<img src={hopWorker} alt="" width="105" height="120" />
					<h3>Your worker and model</h3>
					<p class="sock__where">In your Mistral workspace</p>
					<p>The worker fetches the diff, the model reads it.</p>
				</li>
				<li style="--i:4">
					<img src={hopComment} alt="" width="88" height="64" />
					<h3>Your pull request again</h3>
					<p class="sock__where">On GitHub</p>
					<p>Your App posts the comments and the verdict.</p>
				</li>
			</ol>
		</div>

		<div class="ground">
			<h3 class="ground__title">Not on the path</h3>
			<ul class="ground__list">
				<li>
					<img src={laptop} alt="" width="112" height="84" />
					<h4>Your computer</h4>
					<p>It installs and updates. Close it, reviews keep running.</p>
				</li>
				<li>
					<img src={board} alt="" width="80" height="60" />
					<h4>This website</h4>
					<p>Static pages. It receives no key, no GitHub callback and no event.</p>
				</li>
				<li>
					<img src={mailbox} alt="" width="80" height="72" />
					<h4>The maintainer</h4>
					<p>Publishes the code and the releases. Gets no event, no code, no key and no bill.</p>
				</li>
			</ul>
		</div>
	</div>
</section>

<style>
	.path {
		--focus: var(--sun);
		--step: 6px; /* how much narrower each band gets */
		padding-block: var(--section) 0;
		background:
			var(--stars-off),
			url('../assets/art/stars.png') 100% 0 / 640px 256px repeat-x,
			var(--night);
		image-rendering: pixelated;
		color: var(--ivory);
	}

	.sock {
		margin-top: 3rem;
	}

	.sock__zones {
		display: none;
	}

	/* On a phone the windsock hangs from its hoop; on a wide screen it flies. */
	.sock::before {
		content: '';
		display: block;
		height: 72px;
		margin-bottom: -36px;
		background: url('../assets/art/windsock-mouth-down.svg') 0 0 / 100% 100% no-repeat;
	}

	.sock__bands li {
		position: relative;
		display: grid;
		grid-template: 1fr auto auto 1fr / 5.5rem minmax(0, 1fr);
		column-gap: 1rem;
		align-items: center;
		margin-inline: calc(var(--i) * var(--step));
		padding: 1.5rem 1.75rem 1.5rem 1.5rem;
		background:
			linear-gradient(var(--lit) 0 0) 0 0 / 12px 100% no-repeat,
			linear-gradient(var(--shade) 0 0) 100% 0 / 18px 100% no-repeat,
			var(--band);
		color: var(--ink);
		font-size: 1rem;
		line-height: 1.4;
	}

	.sock__bands li:nth-child(1) {
		--lit: var(--sun-lit);
		--band: var(--sun);
		--shade: var(--sun-shade);
	}
	.sock__bands li:nth-child(2) {
		--lit: var(--tangerine-lit);
		--band: var(--tangerine);
		--shade: var(--tangerine-shade);
	}
	.sock__bands li:nth-child(3) {
		--lit: var(--ember-lit);
		--band: var(--ember);
		--shade: var(--ember-shade);
	}
	.sock__bands li:nth-child(4) {
		--lit: var(--red-lit);
		--band: var(--red);
		--shade: var(--red-shade);
		color: #fff;
	}
	.sock__bands li:nth-child(5) {
		--lit: var(--crimson-lit);
		--band: var(--crimson);
		--shade: var(--crimson-shade);
		color: #fff;
	}

	.sock__bands img {
		grid-row: 1 / -1;
		justify-self: center;
		max-width: 100%;
		height: auto;
	}

	.sock__bands h3 {
		align-self: end;
		font-size: 1.1875rem;
		line-height: 1.3;
	}

	.sock__bands p:last-child {
		margin-top: 0.25rem;
	}

	.sock__where {
		font-weight: 700;
	}

	.ground {
		margin-top: 4rem;
		padding-bottom: var(--section);
	}

	.ground__title {
		font: 400 2rem/2.25rem var(--display);
	}

	.ground__list {
		display: grid;
		gap: 2.5rem;
		margin-top: 2rem;
	}

	.ground__list li {
		display: grid;
		grid-template: auto 1fr / 7rem minmax(0, 1fr);
		gap: 0.25rem 1.25rem;
		align-items: start;
	}

	.ground__list img {
		grid-row: span 2;
		justify-self: center;
	}

	/* From here the windsock flies: five bands, five stops, one mast. */
	@media (min-width: 60rem) {
		.path {
			--step: 8px;
			--drop: 14.5rem; /* from the windsock down to the ground */
			overflow: hidden;
		}
		.sock {
			position: relative;
			margin-top: 2.5rem;
			padding-left: 7rem;
		}
		.sock::before {
			content: none;
		}
		.sock::after {
			content: '';
			position: absolute;
			top: 1rem;
			bottom: calc(-1 * var(--drop));
			left: -8px;
			width: 32px;
			background:
				linear-gradient(var(--ivory) 0 0) 0 0 / 100% 8px no-repeat,
				linear-gradient(var(--ivory) 0 0) 50% 0 / 16px 100% no-repeat;
		}
		.sock__zones {
			display: grid;
			grid-template-columns: 2fr 2fr 1fr;
			margin-bottom: 1.5rem;
			font-weight: 700;
		}
		.sock__zones span {
			position: relative;
			margin-right: 16px;
			padding-bottom: 0.625rem;
			border-bottom: 4px solid;
		}
		.sock__zones span:last-child {
			margin-right: 0;
		}
		.sock__zones span::before,
		.sock__zones span::after {
			content: '';
			position: absolute;
			top: 100%;
			left: 0;
			width: 4px;
			height: 12px;
			background: currentColor;
		}
		.sock__zones span::after {
			right: 0;
			left: auto;
		}
		.sock__bands {
			position: relative;
			display: grid;
			grid-template-columns: repeat(5, minmax(0, 1fr));
		}
		/* The hoop, and the two struts that hold it to the mast */
		.sock__bands::before {
			content: '';
			position: absolute;
			z-index: 1;
			inset: -8px auto -8px -3.5rem;
			width: 5rem;
			background: url('../assets/art/windsock-mouth.svg') 0 0 / 100% 100% no-repeat;
		}
		.sock__bands::after {
			content: '';
			position: absolute;
			inset: 24% auto 24% -6rem;
			width: 3rem;
			border-block: 8px solid var(--ivory);
		}
		.sock__bands li {
			grid-template: none;
			align-content: start;
			gap: 0.5rem;
			/* One pixel of overlap: fractional widths would let the night through. */
			margin: calc(var(--i) * 2 * var(--step)) -1px calc(var(--i) * 2 * var(--step)) 0;
			padding: 3rem 1rem 3.75rem 1.5rem;
			background:
				linear-gradient(var(--lit) 0 0) 0 0 / 100% 24px no-repeat,
				linear-gradient(var(--shade) 0 0) 0 100% / 100% 32px no-repeat,
				var(--band);
			clip-path: polygon(
				0 0,
				50% 0,
				50% var(--step),
				100% var(--step),
				100% calc(100% - var(--step)),
				50% calc(100% - var(--step)),
				50% 100%,
				0 100%
			);
		}
		.sock__bands li:first-child {
			padding-left: 2.5rem;
		}
		.sock__bands img {
			grid-row: auto;
			justify-self: start;
			margin-bottom: 0.5rem;
		}
		/* The brackets above already say it. */
		.sock__where {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
		.ground {
			position: relative;
			padding-left: 7rem;
		}
		.ground__list {
			position: relative;
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 3rem;
		}
		.ground__list::before {
			content: '';
			position: absolute;
			top: calc(84px - 1rem);
			bottom: calc(-1 * var(--section));
			left: -50vw;
			width: 200vw;
			background: var(--night-raised);
		}
		.ground__list li {
			position: relative;
			grid-template: 84px auto 1fr / none;
			gap: 0.25rem;
		}
		.ground__list img {
			grid-row: auto;
			align-self: end;
			justify-self: start;
			margin-bottom: 4px;
		}
		.ground__list h4 {
			padding-top: 1rem;
		}
	}
</style>
