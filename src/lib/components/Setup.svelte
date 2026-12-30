<script lang="ts">
	import { aiInstallPrompt, cli } from '#lib/commands.ts';
	import { links, released } from '#lib/links.ts';
	import AssistantPreview from './AssistantPreview.svelte';
	import BotMention from './BotMention.svelte';
	import CopyCommand from './CopyCommand.svelte';
	import ExternalLink from './ExternalLink.svelte';
</script>

<section class="setup" id="setup" aria-labelledby="setup-title">
	<div class="wrap">
		<div class="section-head">
			<h2 id="setup-title">From download to first mention</h2>
			<p>
				Two ways to install the CLI — from your terminal or with your AI agent. Three moments then
				need you in a browser, because only you can approve them.
			</p>
		</div>

		<div class="methods">
			<h3 class="methods__title">Two ways to install</h3>
			{#if !released}
				<p>
					Nothing is published yet: neither the install scripts and the releases and packages below,
					nor the setup guide, nor the worker archive that setup downloads.
				</p>
			{:else}
				<p>Both methods end at the same guided setup.</p>
			{/if}
			<div class="methods__grid">
				<div class="methods__panel">
					<h4>Terminal</h4>
					<p>
						Run the install command for your system, then <code>mistral-review setup</code>.
					</p>
					<p><b>Linux and macOS</b></p>
					<CopyCommand command={cli.commands.installShell} name="Linux and macOS install" />
					<p><b>Windows PowerShell</b></p>
					<CopyCommand command={cli.commands.installPowerShell} name="Windows PowerShell install" />
					<p>
						Distributed through
						<ExternalLink href={links.cliReleases} label="GitHub" lastWord="Releases" />
						and
						<ExternalLink href={links.packages} label="GitHub" lastWord="Packages" />
						(<code>ghcr.io/mistral-review/mistral-review</code>).
					</p>
				</div>
				<div class="methods__panel">
					<h4>AI agent</h4>
					<p>
						Copy this prompt into your AI agent. It checks your system, installs the official CLI if
						needed, then guides you through setup — asking before creating resources or incurring
						costs, and keeping secrets out of chat.
					</p>
					<CopyCommand command={aiInstallPrompt} name="AI agent" kind="prompt" />
					<p>
						The prompt points to the setup guide; no prior skill is required.
						<ExternalLink href={links.provisioningGuide} label="Read the" lastWord="setup guide" />
					</p>
				</div>
			</div>
		</div>

		<div class="needs">
			<h3 class="needs__title">Before you start</h3>
			<div>
				<h4>On GitHub</h4>
				<ul>
					<li>
						The right to create a GitHub App: your own account, or an organization where you are an
						owner or an App manager.
					</li>
					<li>Admin rights on the repositories you want reviewed.</li>
				</ul>
			</div>
			<div>
				<h4>On Mistral</h4>
				<ul>
					<li>
						Pay-as-you-go turned on, or an Enterprise plan. A Pro, Max or Team subscription alone
						can't host the worker.
					</li>
					<li>The Developer role in the workspace that will be billed, and an API key for it.</li>
				</ul>
			</div>
			<div>
				<h4>On your computer</h4>
				<ul>
					<li>Linux, macOS or Windows, with PowerShell on Windows.</li>
					<li>
						The <code>mistral</code> CLI, signed in with <code>mistral login</code> — the only tool setup
						runs.
					</li>
					<li>
						Your API key in <code>MISTRAL_API_KEY</code>. Setup uses it without storing it.
					</li>
				</ul>
			</div>
		</div>

		<ol class="steps">
			<li>
				<h3>Run setup</h3>
				<p class="where where--local">On your computer</p>
				<CopyCommand command={cli.commands.setup} name="first setup" />
				<p>
					It opens an assistant on your machine, checks your tools, then shows which workspace will
					be billed. Nothing is created before you say yes.
				</p>
				<AssistantPreview />
			</li>
			<li>
				<h3>Create your GitHub App</h3>
				<p class="where where--github">In your browser, on GitHub</p>
				<p>
					The form is filled in. The name must be free on all of GitHub, and it becomes the name of
					your bot.
				</p>
			</li>
			<li>
				<h3>Store the secrets</h3>
				<p class="where where--mistral">In your browser, in Mistral Studio</p>
				<p>
					Setup deploys the worker, which can take 15 minutes. Then you paste the secrets it lists
					into the Secrets Manager, by hand.
				</p>
				<p>
					The deploy uses <code>--from-disk</code>, a flag experimental in the Mistral CLI: if it
					fails, push the extracted release to your own repository and deploy from the pushed commit
					instead.
				</p>
			</li>
			<li>
				<h3>Install the App</h3>
				<p class="where where--github">In your browser, on GitHub</p>
				<p>Pick the repositories to review, and only those.</p>
			</li>
			<li>
				<h3>Mention your bot</h3>
				<p class="where where--github">On a pull request</p>
				<BotMention />
			</li>
		</ol>

		<div class="after">
			<h3 class="after__title">Later, from the same computer</h3>
			<div class="after__row">
				<CopyCommand command={cli.commands.update} name="update" />
				<p>
					Deploys a newer worker; the target version is required (<code>
						--release-version X.Y.Z
					</code>). Your App, settings, secrets, webhook and trigger stay as they are.
				</p>
			</div>
			<div class="after__row">
				<CopyCommand command={cli.commands.doctor} name="doctor" />
				<p>
					Finds what is broken between GitHub and your worker. Changes nothing and prints no secret.
				</p>
			</div>
			<div class="after__row">
				<CopyCommand command={cli.commands.uninstall} name="uninstall" />
				<p>
					Lists everything setup created, then removes its own files from your computer. You delete
					the App, the worker and the secrets yourself, from that list.
				</p>
			</div>
		</div>
	</div>
</section>

<style>
	.setup {
		padding-block: var(--section);
	}

	.methods {
		display: grid;
		gap: 1.5rem;
		margin-top: 3rem;
	}

	.methods__grid {
		display: grid;
		gap: 2.5rem;
	}

	/* Two panels of equal width: the two install methods have equal visibility. */
	.methods__panel {
		display: grid;
		gap: 0.75rem;
		align-content: start;
		min-width: 0;
		border-top: var(--dot) solid var(--ink);
		padding-top: 1rem;
	}

	.needs {
		display: grid;
		gap: 1.75rem 3rem;
		margin-top: 3rem;
	}

	.methods__title,
	.needs__title,
	.after__title {
		font: 400 2rem/2.25rem var(--display);
	}

	.needs ul {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.375rem;
	}

	/* The number sits next to the title; on wide screens the text aligns with it. */
	.steps {
		counter-reset: step;
		display: grid;
		gap: 2.75rem;
		margin-top: 4rem;
	}

	.steps > li {
		counter-increment: step;
		display: grid;
		grid-template-columns: 3rem minmax(0, 1fr);
		gap: 0.625rem 0;
		align-items: center;
	}

	.steps > li::before {
		content: counter(step);
		font: 400 3rem/2.5rem var(--display);
	}

	/* Every direct child but the title spans the full width, including the
	   roots of the child components (CopyCommand, AssistantPreview, BotMention). */
	.steps > li > :global(:not(h3)) {
		grid-column: 1 / -1;
	}

	.where {
		width: fit-content;
		padding: 0 0.5rem;
		font-size: 1rem;
		line-height: 1.625rem;
	}

	.where--local {
		background: var(--local-lit);
	}
	.where--github {
		background: var(--sand);
	}
	.where--mistral {
		background: var(--tangerine-lit);
	}

	.steps :global(.copy-command) {
		max-width: 27rem;
		margin-block: 0.75rem;
	}

	.after {
		display: grid;
		gap: 1.5rem;
		margin-top: 5rem;
	}

	.after :global(pre) {
		font-size: 0.9375rem;
	}

	.after :global(.copy-command) {
		max-width: 29rem;
	}

	.after__row {
		display: grid;
		gap: 0.75rem 3rem;
		align-items: center;
	}

	@media (min-width: 60rem) {
		.methods__grid {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			gap: 3rem;
		}
		.needs {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.needs__title {
			grid-column: 1 / -1;
		}
		.steps {
			--aside: 20rem;
			--aside-gap: 3rem;
			margin-top: 5rem;
			padding-right: calc(var(--aside) + var(--aside-gap));
		}
		.steps > li {
			grid-template-columns: 5rem minmax(0, 1fr);
		}
		.steps > li > :global(:not(h3)) {
			grid-column: 2;
		}
		/* Part of the first step (Run setup), shown beside it where there is room. */
		.steps > li:first-child {
			position: relative;
		}
		.steps > li:first-child :global(.assistant) {
			position: absolute;
			top: 0;
			left: calc(100% + var(--aside-gap));
			width: var(--aside);
			margin: 0;
		}
		.after :global(pre) {
			font-size: 1.125rem;
		}
		.after__row {
			grid-template-columns: 29rem minmax(0, 1fr);
		}
	}

	@media (min-width: 75rem) {
		.steps {
			--aside: 25rem;
			--aside-gap: 5rem;
		}
	}
</style>
