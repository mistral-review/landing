<script lang="ts">
	import { cli } from '#lib/commands.ts';
	import { links, released } from '#lib/links.ts';
	import { trackSourceLinkClick } from '#lib/services/clarity.service.ts';
	import CopyCommand from './CopyCommand.svelte';
	import ReviewCard from './ReviewCard.svelte';
</script>

<section class="hero" aria-labelledby="hero-title">
	<div class="wrap hero__inner">
		<div class="hero__text">
			<h1 id="hero-title">Pull request reviews from your own Mistral workspace</h1>
			<p class="lede">
				Mention your bot on a GitHub pull request. A Mistral model reads the diff from your account,
				then the bot comments on the lines that need attention. This project runs no server in
				between.
			</p>

			{#if !released}
				<p class="hero__hint">
					The CLI and the worker release are not published yet. <a href={links.cliReleases}>
						Follow CLI releases
					</a> to know when installation opens.
				</p>
			{:else}
				<div class="hero__install">
					<h2 class="hero__install-title">Install the CLI</h2>
					<p class="hero__os"><b>Linux and macOS</b></p>
					<CopyCommand
						command={cli.commands.installShell}
						name="install Linux and macOS"
						tracking={{ type: 'install', platform: 'linux-macos' }}
					/>
					<p class="hero__os"><b>Windows PowerShell</b></p>
					<CopyCommand
						command={cli.commands.installPowerShell}
						name="install Windows PowerShell"
						tracking={{ type: 'install', platform: 'windows' }}
					/>
					<p class="hero__agent">
						Prefer an AI agent? <a href="#setup">Copy the install prompt</a> and let it check your system
						and guide you.
					</p>
				</div>

				<p class="hero__next">
					Already installed? <a class="hero__setup-link" href="#setup">Continue to setup</a>
				</p>
			{/if}

			<p class="hero__links">
				<a href={links.org} onclick={() => trackSourceLinkClick('hero')}>Read the source</a>
				<a href="#example">See a real review</a>
			</p>
		</div>

		<div class="hero__mast">
			<div class="windsock" aria-hidden="true"></div>
			<ReviewCard />
		</div>
	</div>
</section>

<style>
	.hero {
		position: relative;
		overflow: hidden;
		background: url('../assets/art/field-day.png') 50% 100% / calc(320 * var(--px))
			calc(58 * var(--px)) repeat-x;
		image-rendering: pixelated;
	}

	.hero__inner {
		display: grid;
	}

	.hero__text {
		display: grid;
		gap: 1.5rem;
		justify-items: start;
		align-content: start;
		padding-block: 1.5rem 2.5rem;
	}

	.hero h1 {
		font-size: 3rem;
		line-height: 3.25rem;
	}

	@media (max-width: 39.99rem) {
		.hero h1 {
			text-wrap: wrap;
		}
	}

	@media (max-width: 21.99rem) {
		.hero h1 {
			font-size: 2rem;
			line-height: 2.25rem;
		}
	}

	.lede {
		max-width: 36rem;
		font-size: 1.25rem;
		line-height: 1.5;
	}

	/* Installation is the primary call to action: both system commands are
	   shown directly, without JavaScript, ahead of any setup step. */
	.hero__install {
		display: grid;
		gap: 0.75rem;
		justify-items: start;
		width: 100%;
	}

	.hero__install-title {
		font: 400 2rem/2.25rem var(--display);
	}

	.hero__os {
		font-size: 1rem;
		line-height: 1.4;
	}

	.hero :global(.copy-command) {
		width: min(27rem, 100% - 2 * var(--dot));
	}

	.hero :global(.copy-command) :global(pre) {
		min-height: 4rem;
	}

	.hero__agent {
		font-size: 1rem;
		line-height: 1.4;
	}

	.hero__agent a {
		font-weight: 700;
	}

	.hero__hint {
		font-size: 1rem;
		line-height: 1.4;
	}

	.hero__next {
		font-size: 1rem;
		line-height: 1.4;
	}

	/* The setup link is the next step after install, not the primary action. */
	.hero__setup-link {
		display: inline-block;
		padding-block: 0.375rem;
		font-size: 1.125rem;
		font-weight: 700;
	}

	.hero__links {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.75rem;
		font-weight: 700;
	}

	.hero__links a {
		padding-block: 0.375rem;
	}

	/* The mast is planted in the wheat; the windsock and the review hang from it. */
	.hero__mast {
		position: relative;
		padding: calc(38 * var(--px)) 0 calc(52 * var(--px)) calc(5 * var(--px));
	}

	.hero__mast::before {
		content: '';
		position: absolute;
		top: 0;
		bottom: calc(14 * var(--px));
		left: 0;
		width: calc(2 * var(--px));
		background: var(--ink);
	}

	.hero__mast::after {
		content: '';
		position: absolute;
		top: 0;
		left: calc(-1 * var(--px));
		width: calc(4 * var(--px));
		height: var(--px);
		background: var(--ink);
	}

	/* Eight frames, played once: the wind rises and streams the sock out. */
	.windsock {
		position: absolute;
		z-index: 1;
		top: calc(1 * var(--px));
		left: calc(2 * var(--px));
		width: calc(100 * var(--px));
		height: calc(98 * var(--px));
		background: url('../assets/art/windsock-gust.png') calc(-700 * var(--px)) 0 /
			calc(800 * var(--px)) calc(98 * var(--px)) no-repeat;
		image-rendering: pixelated;
		pointer-events: none;
	}

	@media (prefers-reduced-motion: no-preference) {
		.windsock {
			animation: gust 1.5s steps(7) 0.7s backwards;
		}
	}

	@keyframes gust {
		from {
			background-position-x: 0;
		}
	}

	/* The review hangs in front of the windsock: the gust passes behind the
	   card, so its text stays readable from the first frame, at the end of
	   the animation and under reduced motion. */
	.hero__mast :global(.review-card) {
		z-index: 2;
	}

	@media (min-width: 40rem) and (max-width: 59.99rem) {
		.hero__mast {
			margin-left: 22%;
		}
	}

	@media (min-width: 60rem) {
		.hero__inner {
			grid-template-columns: calc(50% + 32 * var(--px)) minmax(0, 1fr);
		}
		.hero__text {
			padding: 3rem 3.5rem calc(44 * var(--px)) 0;
		}
		.hero__mast {
			margin-top: 0.5rem;
			padding-bottom: calc(26 * var(--px));
		}
	}

	@media (min-width: 70rem) {
		.hero h1 {
			font-size: 4rem;
			line-height: 4.5rem;
		}
	}
</style>
