<script lang="ts">
	import laptop from '#lib/assets/art/laptop.svg';
	import millNight from '#lib/assets/art/mill-night.svg';
	import { analyticsEnabled } from '#lib/analytics.ts';
	import { links } from '#lib/links.ts';
	import {
		trackDocLinkClick,
		trackReleaseLinkClick,
		trackSourceLinkClick
	} from '#lib/services/clarity.service.ts';
</script>

<footer class="site-footer">
	<div class="night">
		<div class="wrap night__inner">
			<p class="night__line">Switch off your computer. Reviews keep running.</p>
			<div class="night__scene" aria-hidden="true">
				<img class="night__laptop" src={laptop} alt="" width="112" height="84" />
				<img class="night__mill" src={millNight} alt="" width="175" height="200" />
			</div>
		</div>
	</div>
	<div class="wrap site-footer__links">
		<nav aria-label="Workflow repository">
			<h2><a href={links.workflow}>mistral-review/workflow</a></h2>
			<p>The worker that reviews.</p>
			<ul>
				<li>
					<a href={links.docs.configuration} onclick={() => trackDocLinkClick('configuration')}>
						Configuration
					</a>
				</li>
				<li>
					<a href={links.workflowReleases} onclick={() => trackReleaseLinkClick('workflow')}>
						Releases
					</a>
				</li>
				<li><a href={links.support.workflow}>Support</a></li>
			</ul>
		</nav>
		<nav aria-label="CLI repository">
			<h2><a href={links.cli}>mistral-review/cli</a></h2>
			<p>The command that installs it.</p>
			<ul>
				<li>
					<a href={links.cliReleases} onclick={() => trackReleaseLinkClick('cli')}>Releases</a>
				</li>
				<li><a href={links.docs.update} onclick={() => trackDocLinkClick('update')}>Update</a></li>
				<li>
					<a href={links.docs.doctor} onclick={() => trackDocLinkClick('doctor')}>Diagnose</a>
				</li>
				<li>
					<a href={links.docs.uninstall} onclick={() => trackDocLinkClick('uninstall')}>
						Uninstall
					</a>
				</li>
				<li><a href={links.support.cli}>Support</a></li>
			</ul>
		</nav>
		<nav aria-label="Website repository">
			<h2><a href={links.landing}>mistral-review/landing</a></h2>
			<p>This page.</p>
			<ul>
				<li>
					<a href={links.landing} onclick={() => trackSourceLinkClick('footer')}>Site source</a>
				</li>
				<li><a href={links.support.landing}>Support</a></li>
			</ul>
		</nav>
	</div>
	<nav class="wrap site-footer__social" aria-label="Social media">
		<a href={links.social.x}>X</a>
		<a href={links.social.linkedin}>LinkedIn</a>
		<a href={links.social.bluesky}>Bluesky</a>
	</nav>
	{#if analyticsEnabled}
		<p class="wrap site-footer__legal">
			Independent project. Not affiliated with, endorsed by or supported by Mistral AI or GitHub.
			Code under <a href={links.license}>Apache-2.0</a>; the bundled fonts keep
			<a href={links.thirdPartyNotices}>their own licenses</a>. This site uses Microsoft Clarity to
			measure its audience. When you visit, technical data (such as your IP address, browser details
			and a page-view identifier) and usage data (such as pages viewed, clicks, scrolling and the
			campaign link you came from) are sent to Microsoft. Clarity's analytics and advertising
			cookies are denied by default. See the
			<a href={links.microsoftPrivacyStatement}>Microsoft Privacy Statement</a>.
		</p>
	{:else}
		<p class="wrap site-footer__legal">
			Independent project. Not affiliated with, endorsed by or supported by Mistral AI or GitHub.
			Code under <a href={links.license}>Apache-2.0</a>; the bundled fonts keep
			<a href={links.thirdPartyNotices}>their own licenses</a>. This page sets no cookie and
			collects nothing.
		</p>
	{/if}
</footer>

<style>
	.site-footer {
		--focus: var(--sun);
		padding-bottom: 2.5rem;
		background: var(--night);
		color: var(--ivory);
	}

	.night {
		background:
			url('../assets/art/field-night.png') 50% 100% / calc(320 * var(--px)) calc(58 * var(--px))
				repeat-x,
			var(--stars-off),
			url('../assets/art/stars.png') 100% 0 / calc(160 * var(--px)) calc(64 * var(--px)) repeat-x;
		image-rendering: pixelated;
	}

	.night__inner {
		position: relative;
		display: grid;
		padding-top: var(--section);
	}

	.night__line {
		max-width: 40rem;
		font: 400 2rem/2.25rem var(--display);
		text-wrap: balance;
	}

	.night__scene {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		margin-top: 3rem;
		padding-bottom: calc(10 * var(--px));
	}

	.night__scene img {
		height: auto;
	}

	.night__laptop {
		width: calc(28 * var(--px));
	}

	.night__mill {
		width: calc(35 * var(--px));
		margin-bottom: calc(8 * var(--px));
	}

	.site-footer__links {
		display: grid;
		gap: 2.5rem 3rem;
		padding-block: 2.5rem;
	}

	.site-footer__links h2 {
		font: 700 1.25rem/1.4 var(--body);
	}

	.site-footer__links ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.5rem;
		margin-top: 0.5rem;
	}

	.site-footer__links li a {
		display: inline-block;
		padding-block: 0.5rem;
	}

	.site-footer__social {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		padding-bottom: 1.5rem;
	}

	.site-footer__social a {
		padding-block: 0.5rem;
	}

	.site-footer__legal {
		max-width: 75rem;
		font-size: 1rem;
	}

	@media (min-width: 60rem) {
		.night__line {
			font-size: 3rem;
			line-height: 3.25rem;
		}
		.site-footer__links {
			grid-template-columns: 1fr 1.35fr 0.9fr;
		}
	}
</style>
