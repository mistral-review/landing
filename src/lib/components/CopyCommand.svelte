<script lang="ts">
	import {
		trackAiPromptCopy,
		trackInstallCommandCopy,
		trackSetupCommandCopy,
		type SetupCommandName
	} from '#lib/services/clarity.service.ts';
	import Icon from './Icon.svelte';

	interface Props {
		/** Shell command or comment text to display and copy. */
		command: string;
		/** Short accessible name, e.g. "setup" or "review". */
		name: string;
		/**
		 * "command" shows a `$` prompt and labels the group as a command;
		 * "comment" is text to paste on GitHub: no `$`, label ends with "comment";
		 * "prompt" is text to paste into an AI agent: no `$`, label ends with
		 * "prompt". Both paste kinds share the light chip styling.
		 */
		kind?: 'command' | 'comment' | 'prompt';
		/**
		 * Analytics category for the copy event, when the command is an
		 * install command or a setup/lifecycle command. Omitted for comment
		 * chips (bot mentions) which are not tracked. Categorical only:
		 * the command text itself is never sent.
		 */
		tracking?:
			| { type: 'install'; platform: 'linux-macos' | 'windows' }
			| { type: 'setup'; command: SetupCommandName }
			| { type: 'ai-prompt' };
	}

	let { command, name, kind = 'command', tracking }: Props = $props();

	let status = $state<'idle' | 'copied' | 'manual'>('idle');
	let codeElement = $state<HTMLElement | null>(null);

	// Kept in script, not in the template: a long literal text would be
	// re-wrapped by the formatter, embedding newlines into the message.
	let statusMessage = $derived(
		status === 'copied'
			? 'Copied to clipboard.'
			: status === 'manual'
				? `Clipboard unavailable. The ${kind === 'command' ? 'command' : 'text'} is selected: press Ctrl+C (Cmd+C on macOS) to copy it.`
				: ''
	);

	/** Fire the categorical analytics event for a successful copy. */
	function trackCopy(): void {
		if (!tracking) return;
		// Analytics must never break copy feedback: isolate any vendor error.
		try {
			if (tracking.type === 'install') trackInstallCommandCopy(tracking.platform);
			else if (tracking.type === 'setup') trackSetupCommandCopy(tracking.command);
			else if (tracking.type === 'ai-prompt') trackAiPromptCopy();
		} catch {
			// Analytics failure is silent: the copy already succeeded.
		}
	}

	async function copyCommand(): Promise<void> {
		try {
			await navigator.clipboard.writeText(command);
			status = 'copied';
		} catch {
			// Clipboard access refused or unavailable (permission denied, non-secure
			// context): fall back to selecting the text so the user can copy it
			// manually with the keyboard.
			status = 'manual';
			selectCommand();
			return;
		}
		// Fire analytics AFTER the copy result is set, isolated from the
		// clipboard try/catch so a vendor error never shows "Clipboard
		// unavailable" after a successful copy.
		trackCopy();
	}

	function selectCommand(): void {
		if (!codeElement) return;
		const selection = window.getSelection();
		if (!selection) return;
		const range = document.createRange();
		range.selectNodeContents(codeElement);
		selection.removeAllRanges();
		selection.addRange(range);
	}
</script>

<div
	class={[
		'copy-command',
		{
			'copy-command--comment': kind === 'comment',
			'copy-command--prompt': kind === 'prompt'
		}
	]}
	role="group"
	aria-label="{name} {kind}"
>
	<pre><code bind:this={codeElement}>{command}</code></pre>
	<button
		class="copy-command__button"
		type="button"
		onclick={copyCommand}
		aria-label="Copy {name} {kind}"
	>
		<Icon name="copy" /><span>Copy</span>
	</button>
	<p class="copy-command__status" aria-live="polite">{statusMessage}</p>
</div>

<style>
	.copy-command {
		--bg: var(--ink);
		--fg: var(--ivory);
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		margin: var(--dot);
	}

	.copy-command pre {
		display: flex;
		align-items: center;
		min-height: 3.5rem;
		padding: 0.5rem 0.75rem;
		background: var(--bg);
		box-shadow:
			0 calc(-1 * var(--dot)) var(--bg),
			0 var(--dot) var(--bg),
			calc(-1 * var(--dot)) 0 var(--bg);
		color: var(--fg);
		font: 400 1rem/1.4 var(--code);
		white-space: pre-wrap;
	}

	.copy-command code {
		font-size: inherit;
		/* Flex item: allow shrinking so a long unbreakable token (an URL in an
		   install command) wraps instead of overflowing the viewport. */
		min-width: 0;
	}

	.copy-command pre::before {
		content: '$' / '';
		margin-right: 0.6em;
		color: var(--sun);
	}

	.copy-command__button {
		display: none;
		align-items: center;
		gap: 0.5rem;
		padding: 0 0.875rem;
		border: 0;
		background: var(--sun);
		box-shadow:
			0 calc(-1 * var(--dot)) var(--sun),
			0 var(--dot) var(--sun-shade),
			var(--dot) 0 var(--sun);
		color: var(--ink);
		font: 700 1.125rem/1 var(--body);
		cursor: pointer;
	}

	/* The button needs JavaScript: without it the command stays selectable. */
	:global(.js) .copy-command__button {
		display: flex;
	}

	.copy-command__button:hover {
		background: var(--sun-lit);
		box-shadow:
			0 calc(-1 * var(--dot)) var(--sun-lit),
			0 var(--dot) var(--sun-shade),
			var(--dot) 0 var(--sun-lit);
	}

	.copy-command__button:active {
		background: var(--sun-shade);
		box-shadow:
			0 var(--dot) var(--sun-shade),
			var(--dot) 0 var(--sun-shade);
	}

	.copy-command__button:focus-visible {
		position: relative;
		z-index: 1;
		outline-offset: 6px;
	}

	.copy-command__status {
		grid-column: 1 / -1;
		padding-top: 0.625rem;
		font-size: 1rem;
		line-height: 1.4;
	}

	.copy-command__status:empty {
		display: none;
	}

	.copy-command__button :global(.icon) {
		display: none;
	}

	@media (max-width: 23.99rem) {
		.copy-command pre {
			font-size: 0.9375rem;
		}
	}

	@media (min-width: 40rem) {
		.copy-command pre {
			padding-inline: 1rem;
			font-size: 1.125rem;
		}
		.copy-command__button {
			padding: 0 1rem 0 0.75rem;
		}
		.copy-command__button :global(.icon) {
			display: block;
		}
	}

	/* Text to paste somewhere else (GitHub comment, AI-agent prompt),
	   not something for a terminal: light chip, no `$` prompt. */
	.copy-command--comment,
	.copy-command--prompt {
		--bg: var(--cream);
		--fg: var(--ink);
	}

	.copy-command--comment pre::before,
	.copy-command--prompt pre::before {
		content: none;
	}
</style>
