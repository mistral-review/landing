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
			<h2 id="setup-title">From install to first mention</h2>
			<p>
				Install the CLI first — from the hero above, or with one of the two methods below. Setup
				then provisions everything else, with two moments that need you in a browser, because only
				you can approve them.
			</p>
		</div>

		<div class="methods">
			<h3 class="methods__title">Two ways to install</h3>
			{#if !released}
				<p>
					Nothing is published yet: neither the install scripts and the releases below, nor the
					setup guide, nor the worker archive that setup downloads.
				</p>
			{:else}
				<p>Both methods end at the same guided setup.</p>
			{/if}
			<div class="methods__grid">
				<div class="methods__panel">
					<h4>Terminal</h4>
					<p>
						Run the install command for your system, then <code>mistral-review setup</code>
						(see the setup modes below).
					</p>
					<p><b>Linux and macOS</b></p>
					<CopyCommand
						command={cli.commands.installShell}
						name="Linux and macOS install"
						tracking={{ type: 'install', platform: 'linux-macos' }}
					/>
					<p><b>Windows PowerShell</b></p>
					<CopyCommand
						command={cli.commands.installPowerShell}
						name="Windows PowerShell install"
						tracking={{ type: 'install', platform: 'windows' }}
					/>
					<p>
						Distributed through
						<ExternalLink
							href={links.cliReleases}
							label="GitHub"
							lastWord="Releases"
							tracking={{ type: 'release', target: 'cli' }}
						/>.
					</p>
				</div>
				<div class="methods__panel">
					<h4>AI agent</h4>
					<p>
						Copy this prompt into your AI agent. It checks your system, installs the official CLI if
						needed, then guides you through setup — asking before creating resources or incurring
						costs, and keeping secrets out of chat.
					</p>
					<CopyCommand
						command={aiInstallPrompt}
						name="AI agent"
						kind="prompt"
						tracking={{ type: 'ai-prompt' }}
					/>
					<p>
						The prompt points to the setup guide; no prior skill is required.
						<ExternalLink
							href={links.provisioningGuide}
							label="Read the"
							lastWord="setup guide"
							tracking={{ type: 'setup-guide' }}
						/>
					</p>
				</div>
			</div>
		</div>

		<div class="modes">
			<h3 class="modes__title">Two ways to run setup</h3>
			<p>
				Once the CLI is installed, pick how setup talks to you. Both modes use the same provisioning
				engine and open the browser only for the steps only it can do. Running
				<code>mistral-review setup</code> without a flag is a shortcut that defaults to the web wizard.
			</p>
			<div class="modes__grid">
				<div class="modes__panel">
					<h4>Terminal</h4>
					<CopyCommand
						command={cli.commands.setupUiTerminal}
						name="setup terminal"
						tracking={{ type: 'setup', command: 'setup-terminal' }}
					/>
					<p>
						Prompts stay in your terminal. The browser still opens for the GitHub App registration
						and installation steps — only those need it. The GitHub callback runs on the same
						loopback assistant either way.
					</p>
				</div>
				<div class="modes__panel">
					<h4>Web wizard</h4>
					<CopyCommand
						command={cli.commands.setupUiWeb}
						name="setup web"
						tracking={{ type: 'setup', command: 'setup-web' }}
					/>
					<p>
						A guided assistant opens in your browser on <code>127.0.0.1</code> — loopback only, on your
						machine. It shows the workspace that will be billed and the review trigger costs before anything
						is created.
					</p>
				</div>
			</div>
		</div>

		<div class="auth">
			<h3 class="auth__title">Two sign-ins, two jobs</h3>
			<p>
				Setup uses two separate Mistral credentials. They are not interchangeable, and neither one
				is a runtime key.
			</p>
			<div class="auth__grid">
				<div class="auth__panel">
					<h4><code>mistral login</code> — who you are</h4>
					<p>
						Signs the Mistral CLI into your account. Setup reads the selected organization and
						workspace from this session and deploys the worker through it. The workspace it shows
						you is the one Mistral bills.
					</p>
					<p>
						<ExternalLink
							href={links.mistralDocs.cliQuickstart}
							label="Mistral CLI"
							lastWord="quickstart"
							tracking={{ type: 'doc', doc: 'cli-quickstart' }}
						/>
					</p>
				</div>
				<div class="auth__panel">
					<h4><code>MISTRAL_API_KEY</code> — what setup may change</h4>
					<p>
						A temporary API key for the provisioning management calls only: webhooks, triggers and
						secret bindings. Create one in the
						<ExternalLink
							href={links.mistralDocs.apiKeys}
							label="Mistral"
							lastWord="Console"
							tracking={{ type: 'doc', doc: 'api-keys' }}
						/>, with the Developer role on the target workspace. Setup reads it from the environment
						at call time and never stores it. It is never sent to this site or any third party.
					</p>
				</div>
			</div>
			<p class="auth__runtime">
				<b>At runtime, neither is used.</b> The worker runs inside your Mistral workspace and
				authenticates to GitHub with your own App's secrets, provisioned by setup in the Mistral
				Studio Secrets Manager. Mistral bills the workspace for model usage — the provisioning key
				is not a billing key. Later, <code>update</code> reads the key from the environment and asks
				once with a hidden prompt when it is unset; <code>doctor</code> never prompts for a key — when
				one is set in the environment, it uses it for read-only checks of the remote deployment, trigger
				events and workspace identity, and never prints it.
			</p>
			<p class="auth__never">
				<b>Never paste a key into this site, a chat or a command-line argument.</b> Set
				<code>MISTRAL_API_KEY</code> in your own terminal before running setup, using your shell's
				hidden input so the key value is not saved in your shell history, or enter it at the setup
				hidden prompt. When setup is done, clear it from the session:
				<code>unset MISTRAL_API_KEY</code> on Linux/macOS, or
				<code>Remove-Item Env:MISTRAL_API_KEY</code> in PowerShell.
			</p>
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
					<li>The Developer role in the workspace that will be billed.</li>
					<li>
						A temporary provisioning key from the
						<ExternalLink
							href={links.mistralDocs.apiKeys}
							label="Mistral"
							lastWord="Console"
							tracking={{ type: 'doc', doc: 'api-keys' }}
						/>. Setup uses it without storing it.
					</li>
				</ul>
			</div>
			<div>
				<h4>On your computer</h4>
				<ul>
					<li>Linux, macOS or Windows, with PowerShell on Windows.</li>
					<li>
						The <code>mistral</code> CLI, signed in with <code>mistral login</code> — setup reads the
						target workspace from this session and deploys through it.
					</li>
					<li>
						Your provisioning key as <code>MISTRAL_API_KEY</code> in your own terminal, or entered at
						the setup hidden prompt — never typed into a website or a chat.
					</li>
				</ul>
			</div>
		</div>

		<ol class="steps">
			<li>
				<h3>Run setup</h3>
				<p class="where where--local">On your computer</p>
				<CopyCommand
					command={cli.commands.setup}
					name="first setup"
					tracking={{ type: 'setup', command: 'setup' }}
				/>
				<p>
					It checks your tools, shows which workspace will be billed and what the review triggers
					cost, then creates nothing before you say yes. Automatic reviews on every push stay off
					until you explicitly accept their cost — see <a href="#cost">what Mistral bills</a>.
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
				<p class="where where--mistral">In your Mistral workspace</p>
				<p>
					Setup deploys the worker, which can take 15 minutes, then provisions the secrets
					automatically in your Mistral workspace: it shows the exact names and asks you to confirm
					the list as a group, then confirms the binding separately. If a binding cannot be read
					back safely, only that part falls back to a manual Studio checklist.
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
				<CopyCommand
					command={cli.commands.selfUpdate}
					name="self-update"
					tracking={{ type: 'setup', command: 'self-update' }}
				/>
				<p>
					Updates the CLI binary itself, from the official releases. Credential-free and local only:
					no Mistral sign-in, no worker state read or changed.
				</p>
			</div>
			<div class="after__row">
				<CopyCommand
					command={cli.commands.update}
					name="update"
					tracking={{ type: 'setup', command: 'update' }}
				/>
				<p>
					Discovers the newest compatible stable worker release and, only when a newer one exists,
					asks for your explicit confirmation before a redeployment billed to the target workspace —
					discovery alone never deploys. The worker releases on its own cycle, independently from
					the CLI. Your App, settings, secrets, webhook and trigger stay as they are.
				</p>
			</div>
			<div class="after__row">
				<CopyCommand
					command={cli.commands.doctor}
					name="doctor"
					tracking={{ type: 'setup', command: 'doctor' }}
				/>
				<p>
					Finds what is broken between GitHub and your worker. Changes nothing, prints no secret and
					never asks for a key.
				</p>
			</div>
			<div class="after__row">
				<CopyCommand
					command={cli.commands.uninstall}
					name="uninstall"
					tracking={{ type: 'setup', command: 'uninstall' }}
				/>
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

	.modes {
		display: grid;
		gap: 1.5rem;
		margin-top: 4rem;
	}

	.modes__grid {
		display: grid;
		gap: 2.5rem;
	}

	/* Same equal-width pattern as the install methods: both setup modes have
	   equal visibility. */
	.modes__panel {
		display: grid;
		gap: 0.75rem;
		align-content: start;
		min-width: 0;
		border-top: var(--dot) solid var(--ink);
		padding-top: 1rem;
	}

	.auth {
		display: grid;
		gap: 1.5rem;
		margin-top: 4rem;
	}

	.auth__grid {
		display: grid;
		gap: 2.5rem;
	}

	.auth__panel {
		display: grid;
		gap: 0.75rem;
		align-content: start;
		min-width: 0;
		border-top: var(--dot) solid var(--ink);
		padding-top: 1rem;
	}

	.auth__runtime,
	.auth__never {
		max-width: 46rem;
		padding: 1rem 1.25rem;
		background: var(--cream);
	}

	.auth__never {
		background: var(--wheat);
	}

	.needs {
		display: grid;
		gap: 1.75rem 3rem;
		margin-top: 3rem;
	}

	.methods__title,
	.modes__title,
	.auth__title,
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
		.methods__grid,
		.modes__grid,
		.auth__grid {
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
