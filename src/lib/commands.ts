/**
 * Centralized copyable install text displayed on the site: the CLI commands
 * and the AI-agent install prompt.
 *
 * The CLI is installed with a user-space install script (one per system),
 * then `setup` runs the guided local installer. The scripts are served from
 * the CLI repository main branch and download the published release; the
 * interface is verified in ../cli (install.sh, install.ps1,
 * docs/distribution.md, read-only).
 *
 * The script URLs live in `links.ts`; the commands are composed here so that
 * every external URL stays centralized in one file.
 *
 * Other facts verified against the CLI source (../cli, read-only):
 * - `update` without a pin discovers the newest compatible stable worker;
 *   an explicit `--release-version X.Y.Z` pin remains available
 *   (internal/cli/cli.go, internal/release/discovery.go).
 * - `self-update` replaces only the local CLI binary, credential-free,
 *   from the official CLI releases; no worker state is read or changed
 *   (internal/selfupdate/selfupdate.go).
 * - `uninstall` removes local files only; remote resources (App, worker,
 *   secrets) are deleted manually from the inventory it prints
 *   (internal/uninstall/uninstall.go).
 * - `doctor` is read-only, never prints a secret and never prompts for a
 *   key: when MISTRAL_API_KEY is set in the environment, it uses it for
 *   read-only checks of the remote deployment, trigger events and
 *   workspace identity (internal/doctor/doctor.go).
 */

import { links } from './links.ts';

/**
 * Prompt to hand to an AI agent for the agent-assisted install method.
 * Composed from the centralized guide URL so the text and the link can never
 * drift apart. Exact wording required by the project; a test asserts it
 * verbatim. The guide lives at its canonical blob/main location; the URL
 * resolves once the CLI work merges to main (go-live coordinated after the
 * releases).
 */
export const aiInstallPrompt = `Help me install Mistral Review using ${links.provisioningGuide}. Check my system, install the official CLI if needed, then guide me through setup. Ask before creating resources or incurring costs. Keep secrets out of chat and tell me what you verified.`;

export const cli = {
	/** Name of the Go binary once installed on the user's machine. */
	binary: 'mistral-review',
	commands: {
		/** Install on Linux and macOS, from the user-space install script. */
		installShell: `curl -fsSL ${links.installScriptShell} | sh`,
		/** Install on Windows, from PowerShell and the user-space install script. */
		installPowerShell: `irm ${links.installScriptPowerShell} | iex`,
		/**
		 * Guided installer, run after installing the binary. Defaults to the
		 * web wizard (--ui web); the loopback assistant always runs for the
		 * GitHub callback, whatever the mode (internal/cli/cli.go).
		 */
		setup: 'mistral-review setup',
		/**
		 * Setup with terminal prompts: the conversation stays in the terminal,
		 * including the secrets confirmations. The browser still opens for the
		 * GitHub App registration and installation steps — only those need it
		 * (internal/provision/provision.go, internal/terminalui/terminalui.go).
		 */
		setupUiTerminal: 'mistral-review setup --ui terminal',
		/**
		 * Setup with the browser wizard (the default). Explicit flag form,
		 * presented alongside the terminal mode so both are discoverable.
		 */
		setupUiWeb: 'mistral-review setup --ui web',
		/**
		 * Update the worker while keeping target, configuration and secrets.
		 * Without a pin, discovers the newest compatible stable worker release
		 * and asks for explicit confirmation of the billed redeployment only
		 * when a newer release exists; the worker releases independently from
		 * the CLI (internal/cli/workerupdate.go).
		 */
		update: 'mistral-review update',
		/**
		 * Update the local CLI binary itself, from the official CLI releases.
		 * Credential-free and local only: no Mistral sign-in, no worker state
		 * read or changed.
		 */
		selfUpdate: 'mistral-review self-update',
		/**
		 * Diagnose rights, worker, bindings, webhook and trigger. Read-only:
		 * never prompts for a key; when one is set in the environment, uses
		 * it for read-only checks of the remote deployment, trigger events
		 * and workspace identity.
		 */
		doctor: 'mistral-review doctor',
		/**
		 * List created resources, ask for confirmation, then remove the local
		 * files. Remote resources are deleted manually, from that list.
		 */
		uninstall: 'mistral-review uninstall'
	}
} as const;

export type CliCommandName = keyof typeof cli.commands;
