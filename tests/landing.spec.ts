import { expect, test, type Page } from '@playwright/test';
import { aiInstallPrompt, cli } from '../src/lib/commands';
import { links } from '../src/lib/links';
import {
	canonicalUrl,
	resolveBasePath,
	SITE_DESCRIPTION,
	SITE_TITLE,
	SOCIAL_IMAGE_PATH,
	SOCIAL_IMAGE_WIDTH,
	SOCIAL_IMAGE_HEIGHT,
	SOCIAL_IMAGE_ALT,
	absoluteUrl,
	targetOrigin
} from '../src/lib/site';

// The app is served from the base path of the current build target, like in
// production: /landing/ for the GitHub Pages project site (default), / for
// the production root site (BASE_PATH=/). See src/lib/site.ts.
const BASE = resolveBasePath(process.env.BASE_PATH);
const LANDING = `${BASE}/`;
const ORIGIN = 'http://localhost:4173';
const CANONICAL = canonicalUrl(BASE);

// The exact prompt required for the AI-agent install method, verbatim.
const EXPECTED_PROMPT =
	'Help me install Mistral Review using https://github.com/mistral-review/cli/blob/main/docs/provisioning.md. Check my system, install the official CLI if needed, then guide me through setup. Ask before creating resources or incurring costs. Keep secrets out of chat and tell me what you verified.';

// The stuck header occupies the top of the viewport: an anchor target must
// land below it, inside the viewport (1px tolerance for sub-pixel rounding).
async function expectClearOfStickyHeader(page: Page, selector: string): Promise<void> {
	const header = await page.getByRole('banner').boundingBox();
	const target = await page.locator(selector).boundingBox();
	expect(header).not.toBeNull();
	expect(target).not.toBeNull();
	expect(target!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 1);
	expect(target!.y).toBeLessThan(page.viewportSize()!.height);
}

// Fragment navigations scroll instantly; two frames let any pending scroll or
// menu close settle before the geometry is asserted.
async function settleScroll(page: Page): Promise<void> {
	await page.evaluate(
		() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
	);
}

test.describe('landing page', () => {
	test('presents the product and the install commands on the first screen', async ({ page }) => {
		await page.goto(LANDING);
		await expect(page).toHaveTitle(/Mistral Review/);
		const title = page.getByRole('heading', {
			level: 1,
			name: 'Pull request reviews from your own Mistral workspace'
		});
		await expect(title).toBeVisible();
		// Installation is the primary hero CTA: both system install commands
		// are shown directly, ahead of any setup step.
		await expect(
			page.getByRole('group', { name: 'install Linux and macOS command', exact: true })
		).toBeVisible();
		await expect(
			page.getByRole('group', { name: 'install Windows PowerShell command', exact: true })
		).toBeVisible();
		// The setup-only command is no longer the primary instruction in the
		// hero: it moved to the setup section, after install.
		const hero = page.locator('.hero');
		await expect(hero.getByRole('group', { name: 'setup command', exact: true })).toHaveCount(0);
		await expect(hero.getByRole('group', { name: 'first setup command', exact: true })).toHaveCount(
			0
		);
		// On mobile the header navigation is collapsed behind the menu button,
		// so the always-visible hero link is asserted here.
		await expect(page.getByRole('link', { name: 'Read the source' })).toBeVisible();
	});

	test('keeps the first screen really inside the viewport', async ({ page }) => {
		await page.goto(LANDING);
		const viewport = page.viewportSize();
		expect(viewport).not.toBeNull();
		for (const locator of [
			page.getByRole('heading', { level: 1 }),
			page.getByRole('group', { name: 'install Linux and macOS command', exact: true })
		]) {
			const box = await locator.boundingBox();
			expect(box).not.toBeNull();
			expect(box!.y).toBeGreaterThanOrEqual(0);
			expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height);
		}
	});

	test('keeps the review card in front of the windsock in every motion mode', async ({ page }) => {
		await page.goto(LANDING);
		const stacking = () =>
			page.evaluate(() => {
				const card = document.querySelector<HTMLElement>('.review-card');
				const sock = document.querySelector<HTMLElement>('.windsock');
				if (!card || !sock) return null;
				const cardStyle = getComputedStyle(card);
				const sockStyle = getComputedStyle(sock);
				return {
					cardZ: Number(cardStyle.zIndex),
					sockZ: Number(sockStyle.zIndex),
					cardPosition: cardStyle.position,
					sockPosition: sockStyle.position
				};
			});
		// Positioned siblings of the mast: the higher z-index paints on top and
		// the card's opaque frame hides the sock behind it. This holds from the
		// first frame through the end of the gust animation.
		const animated = await stacking();
		expect(animated).not.toBeNull();
		expect(animated!.cardPosition).not.toBe('static');
		expect(animated!.sockPosition).not.toBe('static');
		expect(animated!.cardZ).toBeGreaterThan(animated!.sockZ);
		// Reduced motion: the gust does not play, the card still stacks above.
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const reduced = await stacking();
		expect(reduced).not.toBeNull();
		expect(reduced!.cardZ).toBeGreaterThan(reduced!.sockZ);
	});

	test('lists the setup, self-update, update, doctor and uninstall commands', async ({ page }) => {
		await page.goto(LANDING);
		for (const [name, key] of [
			['self-update', 'selfUpdate'],
			['update', 'update'],
			['doctor', 'doctor'],
			['uninstall', 'uninstall']
		] as const) {
			const group = page.getByRole('group', { name: `${name} command`, exact: true });
			await expect(group).toBeVisible();
			await expect(group.locator('code')).toHaveText(cli.commands[key]);
		}
		// Without a pin, update discovers the newest compatible stable worker.
		await expect(
			page.getByRole('group', { name: 'update command', exact: true }).locator('code')
		).toHaveText('mistral-review update');
		// self-update replaces only the local CLI binary, credential-free.
		await expect(
			page.getByRole('group', { name: 'self-update command', exact: true }).locator('code')
		).toHaveText('mistral-review self-update');
		// Both explicit setup modes are presented with their centralized commands.
		await expect(
			page.getByRole('group', { name: 'setup terminal command', exact: true }).locator('code')
		).toHaveText(cli.commands.setupUiTerminal);
		await expect(
			page.getByRole('group', { name: 'setup web command', exact: true }).locator('code')
		).toHaveText(cli.commands.setupUiWeb);
		// The first setup step uses the default setup command (web wizard).
		await expect(
			page.getByRole('group', { name: 'first setup command', exact: true }).locator('code')
		).toHaveText(cli.commands.setup);
	});

	test('shows the install command of each system and its distribution channel', async ({
		page
	}) => {
		await page.goto(LANDING);
		// One user-space install script per system (verified in ../cli).
		const shell = page.getByRole('group', { name: 'Linux and macOS install command', exact: true });
		await expect(shell.locator('code')).toHaveText(cli.commands.installShell);
		const powerShell = page.getByRole('group', {
			name: 'Windows PowerShell install command',
			exact: true
		});
		await expect(powerShell.locator('code')).toHaveText(cli.commands.installPowerShell);
		// Released state: both methods end at the same guided setup.
		// String matching normalizes whitespace, unlike a regex.
		await expect(
			page.getByText('Both methods end at the same guided setup.', { exact: false })
		).toBeVisible();
		// The distribution channel uses the centralized link.
		await expect(page.getByRole('link', { name: 'GitHub Releases', exact: true })).toHaveAttribute(
			'href',
			links.cliReleases
		);
		// The OCI package is not confirmed public: it is not presented as a channel.
		await expect(page.getByRole('link', { name: 'GitHub Packages', exact: true })).toHaveCount(0);
		await expect(page.getByText(/ghcr\.io/)).toHaveCount(0);
	});

	test('presents two install methods of equal visibility at the journey entry', async ({
		page
	}, testInfo) => {
		await page.goto(LANDING);
		// The choice is visible at the entry of the setup journey.
		await expect(page.getByRole('heading', { name: 'Two ways to install' })).toBeVisible();
		// Terminal method: both OS commands.
		await expect(
			page.getByRole('group', { name: 'Linux and macOS install command', exact: true })
		).toBeVisible();
		await expect(
			page.getByRole('group', { name: 'Windows PowerShell install command', exact: true })
		).toBeVisible();
		// AI agent method: the prompt chip and its guide link.
		const prompt = page.getByRole('group', { name: 'AI agent prompt', exact: true });
		await expect(prompt).toBeVisible();
		await expect(prompt.locator('code')).toHaveText(aiInstallPrompt);
		await expect(page.getByRole('link', { name: 'Read the setup guide' })).toHaveAttribute(
			'href',
			links.provisioningGuide
		);
		// Equal visibility: on wide screens both panels share the row equally.
		if (!testInfo.project.name.startsWith('mobile')) {
			const panels = page.locator('.methods__panel');
			const terminal = await panels.nth(0).boundingBox();
			const agent = await panels.nth(1).boundingBox();
			expect(terminal).not.toBeNull();
			expect(agent).not.toBeNull();
			expect(Math.abs(terminal!.width - agent!.width)).toBeLessThanOrEqual(1);
			expect(Math.abs(terminal!.y - agent!.y)).toBeLessThanOrEqual(1);
		}
		// Released state: no pre-publication mention remains visible.
		await expect(page.getByText('Nothing is published yet', { exact: false })).toHaveCount(0);
		await expect(page.getByText('in preparation', { exact: false })).toHaveCount(0);
		await expect(
			page.getByText('Both methods end at the same guided setup.', { exact: false })
		).toBeVisible();
	});

	test('copies the exact AI agent prompt, by keyboard', async ({ page, context }, testInfo) => {
		// The centralized prompt matches the required text verbatim.
		expect(aiInstallPrompt).toBe(EXPECTED_PROMPT);
		const isWebKit = testInfo.project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await page.goto(LANDING);
		const group = page.getByRole('group', { name: 'AI agent prompt', exact: true });
		const button = group.getByRole('button', { name: 'Copy AI agent prompt' });
		// Keyboard activation: focus the button and press Enter.
		await button.focus();
		await expect(button).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(group.getByText('Copied to clipboard.')).toBeVisible();
		if (!isWebKit) {
			const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
			expect(clipboardText).toBe(EXPECTED_PROMPT);
		}
	});

	test('falls back to manual selection when the prompt copy is refused', async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(navigator, 'clipboard', {
				configurable: true,
				value: {
					writeText: () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'))
				}
			});
		});
		await page.goto(LANDING);
		const group = page.getByRole('group', { name: 'AI agent prompt', exact: true });
		await group.getByRole('button', { name: 'Copy AI agent prompt' }).click();
		// Accessible feedback through the aria-live status.
		await expect(group.getByText(/Clipboard unavailable/)).toBeVisible();
		const selectedText = await page.evaluate(() => window.getSelection()?.toString() ?? '');
		expect(selectedText).toBe(EXPECTED_PROMPT);
	});

	test('presents both setup modes after install, with the terminal callback explained', async ({
		page
	}) => {
		await page.goto(LANDING);
		// Both modes are explicit before starting (cli#9): web wizard and
		// terminal, presented with equal visibility using centralized commands.
		await expect(page.getByRole('heading', { name: 'Two ways to run setup' })).toBeVisible();
		const web = page.getByRole('group', { name: 'setup web command', exact: true });
		await expect(web.locator('code')).toHaveText(cli.commands.setupUiWeb);
		const terminal = page.getByRole('group', { name: 'setup terminal command', exact: true });
		await expect(terminal.locator('code')).toHaveText(cli.commands.setupUiTerminal);
		// The bare `mistral-review setup` shortcut is mentioned as defaulting to web.
		await expect(page.getByText(/shortcut that defaults to the web wizard/i)).toBeVisible();
		// The terminal mode still opens the browser for the GitHub callback:
		// the explanation says so explicitly.
		await expect(
			page.getByText(/browser still opens for the GitHub App registration/i)
		).toBeVisible();
		await expect(page.getByText(/loopback assistant either way/i)).toBeVisible();
		// Both mode panels share the row equally on wide screens.
		const panels = page.locator('.modes__panel');
		await expect(panels).toHaveCount(2);
	});

	test('presents automatic secrets provisioning and the CLI/worker update distinction', async ({
		page
	}) => {
		await page.goto(LANDING);
		// Secrets are provisioned automatically into the Mistral workspace,
		// not pasted by hand into the Studio Secrets Manager.
		// String matching with exact:false normalizes whitespace, unlike a regex.
		await expect(
			page.getByText('provisions the secrets automatically', { exact: false })
		).toBeVisible();
		// The CLI confirms the explicit list of exact names as a group, then
		// confirms the binding separately — never a prompt before each write.
		await expect(page.getByText('confirm the list as a group', { exact: false })).toBeVisible();
		await expect(page.getByText('confirms the binding separately', { exact: false })).toBeVisible();
		await expect(page.getByText(/before each write/i)).toHaveCount(0);
		// Storage is described in the Mistral workspace, never as local.
		await expect(
			page.getByText('automatically in your Mistral workspace', { exact: false })
		).toBeVisible();
		await expect(page.getByText(/stored (locally|on your computer)/i)).toHaveCount(0);
		// Safe exception: only the binding portion falls back to a manual
		// Studio checklist when it cannot be read back safely.
		await expect(
			page.getByText('falls back to a manual Studio checklist', { exact: false })
		).toBeVisible();
		await expect(page.getByText(/stored by hand/i)).toHaveCount(0);
		// The runtime secrets are described as provisioned by setup, not
		// stored by hand.
		await expect(
			page.getByText('provisioned by setup in the Mistral', { exact: false })
		).toBeVisible();
		// CLI self-update and worker update are presented as separate
		// operations: self-update is credential-free and local only.
		await expect(page.getByText('Updates the CLI binary itself', { exact: false })).toBeVisible();
		await expect(page.getByText('Credential-free and local', { exact: false })).toBeVisible();
		// The worker releases independently from the CLI, with no hardcoded
		// version claim.
		await expect(page.getByText('independently from the CLI', { exact: false })).toBeVisible();
		await expect(page.getByText(/still at \d+\.\d+\.\d+/i)).toHaveCount(0);
		// The worker update discovers the newest compatible stable release and
		// asks for explicit confirmation of the billed redeployment only when
		// a newer release exists; discovery alone never deploys.
		await expect(
			page.getByText('Discovers the newest compatible stable worker release', { exact: false })
		).toBeVisible();
		await expect(page.getByText('only when a newer one exists', { exact: false })).toBeVisible();
		await expect(
			page.getByText(/explicit confirmation before a redeployment billed/i)
		).toBeVisible();
		await expect(page.getByText(/discovery alone never deploys/i)).toBeVisible();
		// No stale web-bug warning remains.
		await expect(page.getByText(/prefer the terminal mode/i)).toHaveCount(0);
		await expect(page.getByText(/forbidden: invalid origin or token/i)).toHaveCount(0);
		await expect(page.getByText(/recommended on v0\.1\.0/i)).toHaveCount(0);
	});

	test('explains the two Mistral sign-ins and never solicits a key', async ({ page }) => {
		await page.goto(LANDING);
		// Two separate credentials, explained up front (cli#8).
		await expect(page.getByRole('heading', { name: 'Two sign-ins, two jobs' })).toBeVisible();
		await expect(page.getByText(/mistral login/, { exact: false }).first()).toBeVisible();
		await expect(page.getByText(/MISTRAL_API_KEY/, { exact: false }).first()).toBeVisible();
		// The provisioning key is temporary, read from the environment, never
		// stored, and never sent to this site or a third party.
		await expect(page.getByText(/never stores it/i)).toBeVisible();
		await expect(page.getByText(/never sent to this site or any third party/i)).toBeVisible();
		// Runtime credentials are explained separately: the worker uses the
		// GitHub App secrets in the Studio Secrets Manager, not the key.
		await expect(page.getByText(/At runtime, neither is used/i)).toBeVisible();
		// Doctor never prompts for a key; when one is set, it uses it for
		// read-only checks of the remote deployment, events and identity.
		await expect(page.getByText(/doctor never prompts for a key/i)).toBeVisible();
		await expect(page.getByText(/read-only checks of the remote deployment/i)).toBeVisible();
		// The inaccurate "only reports whether one is set" claim is gone.
		await expect(page.getByText(/only reports whether/i)).toHaveCount(0);
		// A verified link to create the key in the Mistral Console.
		await expect(
			page.getByRole('link', { name: 'Mistral Console', exact: true }).first()
		).toHaveAttribute('href', links.mistralDocs.apiKeys);
		// The site never solicits a key: no input, textarea or form asks for one.
		await expect(page.locator('input[type="password"]')).toHaveCount(0);
		await expect(page.locator('input[name*="key" i]')).toHaveCount(0);
		await expect(page.locator('textarea[name*="key" i]')).toHaveCount(0);
		await expect(page.locator('form')).toHaveCount(0);
		// The "never paste a key" warning is visible, with safe handling
		// guidance: hidden input to keep the key out of shell history, the
		// setup hidden prompt as an alternative, and session cleanup commands
		// that do not contain the key value.
		await expect(page.getByText(/Never paste a key into this site/i)).toBeVisible();
		await expect(page.getByText(/hidden input so the key value is not saved/i)).toBeVisible();
		await expect(page.getByText(/setup hidden prompt/i)).toBeVisible();
		await expect(page.getByText(/unset MISTRAL_API_KEY/i)).toBeVisible();
		// No raw-key command lines: no export with a key literal placeholder.
		await expect(page.getByText(/export MISTRAL_API_KEY=/i)).toHaveCount(0);
		await expect(page.getByText(/\$env:MISTRAL_API_KEY=/i)).toHaveCount(0);
		// No unverified claims: no safe-resume guarantee, no verified
		// revocation promise.
		await expect(page.getByText(/resume safely/i)).toHaveCount(0);
		await expect(page.getByText(/revoke it once setup is done/i)).toHaveCount(0);
	});

	test('announces the Apache-2.0 code license and keeps the font licenses distinct', async ({
		page
	}) => {
		await page.goto(LANDING);
		// String matching normalizes whitespace, unlike a regex.
		await expect(page.getByText('Code under', { exact: false })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Apache-2.0', exact: true })).toHaveAttribute(
			'href',
			links.license
		);
		await expect(
			page.getByRole('link', { name: 'their own licenses', exact: true })
		).toHaveAttribute('href', links.thirdPartyNotices);
	});

	test('centralized links point to the right repositories', async ({ page }, testInfo) => {
		await page.goto(LANDING);
		await expect(
			page.getByRole('link', { name: 'mistral-review/workflow', exact: true })
		).toHaveAttribute('href', links.workflow);
		await expect(
			page.getByRole('link', { name: 'mistral-review/cli', exact: true })
		).toHaveAttribute('href', links.cli);
		await expect(
			page.getByRole('link', { name: 'mistral-review/landing', exact: true })
		).toHaveAttribute('href', links.landing);
		// The source calls to action point to the organization, as in the
		// design mockup (data-link="org").
		// On mobile the header navigation is collapsed: open the menu first,
		// because role selectors do not match hidden elements.
		if (testInfo.project.name.startsWith('mobile')) {
			await page.getByRole('button', { name: 'Menu' }).click();
		}
		await expect(page.getByRole('link', { name: 'Source code' })).toHaveAttribute(
			'href',
			links.org
		);
		await expect(page.getByRole('link', { name: 'Read the source' })).toHaveAttribute(
			'href',
			links.org
		);
		// The footer docs links target the exact documentation sections
		// (anchors verified in ../cli and ../workflow).
		const workflowNav = page.getByRole('navigation', { name: 'Workflow repository' });
		const cliNav = page.getByRole('navigation', { name: 'CLI repository' });
		await expect(
			workflowNav.getByRole('link', { name: 'Configuration', exact: true })
		).toHaveAttribute('href', links.docs.configuration);
		await expect(cliNav.getByRole('link', { name: 'Update', exact: true })).toHaveAttribute(
			'href',
			links.docs.update
		);
		await expect(cliNav.getByRole('link', { name: 'Diagnose', exact: true })).toHaveAttribute(
			'href',
			links.docs.doctor
		);
		await expect(cliNav.getByRole('link', { name: 'Uninstall', exact: true })).toHaveAttribute(
			'href',
			links.docs.uninstall
		);
		expect(links.docs.configuration).toBe(
			'https://github.com/mistral-review/workflow/blob/main/docs/release-contract.md#environment-variable-contract'
		);
		expect(links.docs.update).toBe(
			'https://github.com/mistral-review/cli/blob/main/docs/provisioning.md#update'
		);
		expect(links.docs.doctor).toBe(
			'https://github.com/mistral-review/cli/blob/main/docs/provisioning.md#doctor'
		);
		expect(links.docs.uninstall).toBe(
			'https://github.com/mistral-review/cli/blob/main/docs/provisioning.md#uninstall'
		);
	});

	test('links to the real public demo review', async ({ page }) => {
		await page.goto(LANDING);
		await expect(page.getByRole('link', { name: 'Demo pull request (public)' })).toHaveAttribute(
			'href',
			links.demoPullRequest
		);
		await expect(
			page.getByRole('link', { name: /General review summary on GitHub/ })
		).toHaveAttribute('href', links.demoGeneralSummary);
		await expect(
			page.getByRole('link', { name: /Security review summary on GitHub/ })
		).toHaveAttribute('href', links.demoSecuritySummary);
		// The inline finding of line 290, not the README one.
		await expect(page.getByRole('link', { name: /Full comment on GitHub/ })).toHaveAttribute(
			'href',
			links.demoInlineFinding
		);
		expect(links.demoInlineFinding).toContain('discussion_r5089954225');
	});

	test('has no horizontal overflow', async ({ page }) => {
		await page.goto(LANDING);
		const hasOverflow = await page.evaluate(
			() => document.documentElement.scrollWidth > document.documentElement.clientWidth
		);
		expect(hasOverflow).toBe(false);
	});

	test('copy button writes the command to the clipboard and confirms it', async ({
		page,
		context
	}, testInfo) => {
		// WebKit does not support clipboard permissions in Playwright: the
		// write still works with the user gesture of the click, but the
		// read-back cannot be granted, so it is only asserted elsewhere.
		const isWebKit = testInfo.project.name.includes('webkit');
		if (!isWebKit) await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await page.goto(LANDING);
		const group = page.getByRole('group', { name: 'setup terminal command', exact: true });
		await group.getByRole('button', { name: 'Copy setup terminal command' }).click();
		await expect(group.getByText('Copied to clipboard.')).toBeVisible();
		if (!isWebKit) {
			const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
			expect(clipboardText).toBe(cli.commands.setupUiTerminal);
		}
		// The install scripts copy too, from the static /landing/ site.
		for (const [name, command] of [
			['Linux and macOS install', cli.commands.installShell],
			['Windows PowerShell install', cli.commands.installPowerShell]
		] as const) {
			const installGroup = page.getByRole('group', { name: `${name} command`, exact: true });
			await installGroup.getByRole('button', { name: `Copy ${name} command` }).click();
			await expect(installGroup.getByText('Copied to clipboard.')).toBeVisible();
			if (!isWebKit) {
				const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
				expect(clipboardText).toBe(command);
			}
		}
	});

	test('falls back to manual selection when the clipboard is refused', async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(navigator, 'clipboard', {
				configurable: true,
				value: {
					writeText: () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'))
				}
			});
		});
		await page.goto(LANDING);
		const group = page.getByRole('group', { name: 'setup terminal command', exact: true });
		await group.getByRole('button', { name: 'Copy setup terminal command' }).click();
		await expect(group.getByText(/Clipboard unavailable/)).toBeVisible();
		const selectedText = await page.evaluate(() => window.getSelection()?.toString() ?? '');
		expect(selectedText).toBe(cli.commands.setupUiTerminal);
	});

	test('is keyboard navigable with a visible focus indicator', async ({ page }, testInfo) => {
		await page.goto(LANDING);
		// WebKit follows the Safari default: plain Tab only reaches form
		// controls and scrollable regions. Option+Tab (Alt+Tab) is Safari's
		// full-keyboard-access modifier and tabs through links and buttons.
		const tabKey = testInfo.project.name.includes('webkit') ? 'Alt+Tab' : 'Tab';
		await page.keyboard.press(tabKey);
		const firstStop = await page.evaluate(() => {
			const el = document.activeElement;
			if (!(el instanceof HTMLElement)) return null;
			const style = getComputedStyle(el);
			return {
				tag: el.tagName,
				outlineStyle: style.outlineStyle,
				outlineWidth: style.outlineWidth
			};
		});
		expect(firstStop).not.toBeNull();
		expect(['A', 'BUTTON']).toContain(firstStop?.tag);
		expect(firstStop?.outlineStyle).not.toBe('none');
		expect(Number.parseFloat(firstStop?.outlineWidth ?? '0')).toBeGreaterThan(0);
	});

	test('skip link moves focus to the main content', async ({ page }, testInfo) => {
		await page.goto(LANDING);
		const tabKey = testInfo.project.name.includes('webkit') ? 'Alt+Tab' : 'Tab';
		await page.keyboard.press(tabKey);
		await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(page.locator('#main')).toBeFocused();
	});

	test('mobile menu opens, closes with Escape and returns focus', async ({ page }, testInfo) => {
		await page.goto(LANDING);
		const button = page.getByRole('button', { name: 'Menu' });
		const nav = page.getByRole('navigation', { name: 'Main' });
		if (!testInfo.project.name.startsWith('mobile')) {
			// On wide screens the links are always visible, without the button.
			await expect(button).toBeHidden();
			await expect(nav).toBeVisible();
			return;
		}
		await expect(button).toBeVisible();
		await expect(button).toHaveAttribute('aria-expanded', 'false');
		await expect(nav).toBeHidden();
		await button.click();
		await expect(button).toHaveAttribute('aria-expanded', 'true');
		await expect(nav).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(button).toHaveAttribute('aria-expanded', 'false');
		await expect(nav).toBeHidden();
		await expect(button).toBeFocused();
		// A link closes the menu too.
		await button.click();
		await nav.getByRole('link', { name: 'Setup' }).click();
		await expect(button).toHaveAttribute('aria-expanded', 'false');
	});

	test('custom bot name updates the mention comments', async ({ page }) => {
		await page.goto(LANDING);
		const input = page.getByLabel('Name of your GitHub App');
		await expect(input).toHaveValue('my-team-review');
		const review = page.getByRole('group', { name: 'review comment', exact: true });
		const security = page.getByRole('group', { name: 'security comment', exact: true });
		await expect(review.locator('code')).toHaveText('@my-team-review review');
		await expect(security.locator('code')).toHaveText('@my-team-review security');
		// GitHub turns an App name into its handle: lowercase, dashes, no accents.
		await input.fill('Mon Equipe Review!');
		await expect(review.locator('code')).toHaveText('@mon-equipe-review review');
		await expect(security.locator('code')).toHaveText('@mon-equipe-review security');
		await input.fill('');
		await expect(review.locator('code')).toHaveText('@your-bot review');
	});

	test('makes no external request and leaks no typed value', async ({ page }) => {
		const requests: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		await page.goto(LANDING);
		await page.getByLabel('Name of your GitHub App').fill('Secret Project Name');
		// Copying the AI-agent prompt must not send it anywhere either.
		await page.getByRole('button', { name: 'Copy AI agent prompt' }).click();
		await page.waitForLoadState('networkidle');
		expect(requests.length).toBeGreaterThan(0);
		for (const url of requests) {
			expect(url.startsWith(ORIGIN)).toBe(true);
			expect(url).not.toContain('Secret');
			expect(url).not.toContain('Help%20me');
		}
	});

	test('loads every asset without an error response', async ({ page }) => {
		const failures: string[] = [];
		page.on('response', (response) => {
			if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
		});
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');
		expect(failures).toEqual([]);
	});

	test('shows the released state and ignores release URL parameters', async ({ page }) => {
		await page.goto(LANDING);
		// Released: the pre-release strip is gone, the hero shows the install
		// commands and points to the on-page setup for the next step.
		await expect(page.getByRole('complementary', { name: 'Release status' })).toHaveCount(0);
		await expect(
			page.getByRole('link', { name: 'Continue to setup', exact: true })
		).toHaveAttribute('href', '#setup');
		await expect(page.getByText('Run it after', { exact: false })).toHaveCount(0);
		// No outdated pre-publication mention remains visible.
		await expect(page.getByText(/No release yet/)).toHaveCount(0);
		await expect(page.getByText("isn't released", { exact: false })).toHaveCount(0);
		// The experimental-deployment reserve stays visible.
		await expect(page.getByText('--from-disk', { exact: false })).toBeVisible();
		await expect(page.getByText('experimental in the Mistral CLI', { exact: false })).toBeVisible();
		// No URL parameter simulates a different publication state.
		await page.goto(`${LANDING}?release=none`);
		await expect(page.getByRole('complementary', { name: 'Release status' })).toHaveCount(0);
		await expect(
			page.getByRole('link', { name: 'Continue to setup', exact: true })
		).toHaveAttribute('href', '#setup');
		// The page is indexable: no noindex robots meta anywhere.
		await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
	});

	test('diff excerpts are labelled, focusable regions', async ({ page }) => {
		await page.goto(LANDING);
		const diff = page.getByRole('region', {
			name: 'Excerpt of test_workflow.py, lines 287 to 290'
		});
		await expect(diff).toHaveAttribute('tabindex', '0');
		await diff.focus();
		await expect(diff).toBeFocused();
		await expect(
			page.getByRole('region', { name: 'Invented code sample, lines 40 to 42' })
		).toHaveAttribute('tabindex', '0');
	});

	test('keeps content, links and commands readable without JavaScript', async ({ browser }) => {
		const context = await browser.newContext({
			javaScriptEnabled: false,
			baseURL: ORIGIN,
			viewport: { width: 412, height: 915 }
		});
		try {
			const page = await context.newPage();
			await page.goto(LANDING);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			// Without JavaScript the links stay visible and the menu button stays hidden.
			await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
			await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
			// The sticky header is a progressive enhancement: without JavaScript
			// it stays in flow, so the expanded navigation remains reachable.
			expect(
				await page.getByRole('banner').evaluate((el) => getComputedStyle(el).position)
			).not.toBe('sticky');
			// Copy buttons need JavaScript; the command text stays readable.
			await expect(page.getByRole('button', { name: 'Copy setup terminal command' })).toBeHidden();
			await expect(
				page.getByRole('group', { name: 'setup terminal command', exact: true }).locator('code')
			).toHaveText(cli.commands.setupUiTerminal);
			await expect(
				page.getByRole('group', { name: 'setup web command', exact: true }).locator('code')
			).toHaveText(cli.commands.setupUiWeb);
			// The hero install commands are readable without JavaScript too.
			await expect(
				page
					.getByRole('group', { name: 'install Linux and macOS command', exact: true })
					.locator('code')
			).toHaveText(cli.commands.installShell);
			await expect(
				page
					.getByRole('group', { name: 'install Windows PowerShell command', exact: true })
					.locator('code')
			).toHaveText(cli.commands.installPowerShell);
			// The FAQ toggles natively.
			await page.getByText('Is this a Mistral product?').click();
			await expect(page.getByText(/No\. It is an independent project/)).toBeVisible();
			// Anchors still land in view without JavaScript: the header is in
			// flow, so nothing covers the target.
			await page.goto(`${LANDING}#faq`);
			await expect(page.locator('#faq')).toBeInViewport();
		} finally {
			await context.close();
		}
	});

	test('declares the canonical URL and social meta of the build target', async ({ page }) => {
		await page.goto(LANDING);
		// Each target canonicalizes to itself (see src/lib/site.ts): the Pages
		// fallback to mistral-review.github.io/landing/, the production root
		// build to mistral-review.com/.
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', CANONICAL);
		await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', CANONICAL);
		await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
		await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
			'content',
			'Mistral Review'
		);
		await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', SITE_TITLE);
		await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
			'content',
			SITE_DESCRIPTION
		);
		await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
			'content',
			'summary_large_image'
		);
		await expect(page.locator('meta[name="description"]')).toHaveAttribute(
			'content',
			SITE_DESCRIPTION
		);
		const socialImage = absoluteUrl(BASE, SOCIAL_IMAGE_PATH);
		expect(SITE_TITLE.length).toBeLessThanOrEqual(60);
		await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', socialImage);
		await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
			'content',
			SOCIAL_IMAGE_ALT
		);
		await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute(
			'content',
			String(SOCIAL_IMAGE_WIDTH)
		);
		await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute(
			'content',
			String(SOCIAL_IMAGE_HEIGHT)
		);
		await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
			'content',
			socialImage
		);
		await expect(page.locator('meta[name="twitter:site"]')).toHaveAttribute(
			'content',
			'@mistralreview'
		);
		await expect(page.locator('meta[name="twitter:creator"]')).toHaveAttribute(
			'content',
			'@mistralreview'
		);
		const social = page.getByRole('navigation', { name: 'Social media' });
		for (const [label, url] of [
			['X', links.social.x],
			['LinkedIn', links.social.linkedin],
			['Bluesky', links.social.bluesky]
		]) {
			await expect(social.getByRole('link', { name: label, exact: true })).toHaveAttribute(
				'href',
				url
			);
		}
		// Structured data describes the same canonical URL and publisher.
		const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
		expect(jsonLd).not.toBeNull();
		const data = JSON.parse(jsonLd!);
		expect(data['@context']).toBe('https://schema.org');
		const website = data['@graph'].find((node: { '@type': string }) => node['@type'] === 'WebSite');
		const organization = data['@graph'].find(
			(node: { '@type': string }) => node['@type'] === 'Organization'
		);
		expect(website.url).toBe(CANONICAL);
		expect(website.publisher['@id']).toBe(organization['@id']);
		expect(organization.sameAs).toEqual([links.org, ...Object.values(links.social)]);
		expect(organization.logo).toBe(absoluteUrl(BASE, '/project-logo.png'));
	});

	test('serves the real social-card image and project logo', async ({ request }) => {
		for (const [file, width, height] of [
			[SOCIAL_IMAGE_PATH, SOCIAL_IMAGE_WIDTH, SOCIAL_IMAGE_HEIGHT],
			['/project-logo.png', 256, 256]
		] as const) {
			const response = await request.get(`${BASE}${file}`);
			expect(response.ok()).toBe(true);
			expect(response.headers()['content-type']).toContain('image/png');
			const png = await response.body();
			expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
			expect(png.readUInt32BE(16)).toBe(width);
			expect(png.readUInt32BE(20)).toBe(height);
		}
	});

	test('enforces a static CSP without blocking hydration, fonts or controls', async ({ page }) => {
		const violations: string[] = [];
		page.on('console', (message) => {
			if (/content security policy|violates the following|refused to load/i.test(message.text()))
				violations.push(message.text());
		});
		await page.goto(LANDING);
		await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
			'content',
			'strict-origin-when-cross-origin'
		);
		const csp = await page
			.locator('meta[http-equiv="content-security-policy" i]')
			.getAttribute('content');
		expect(csp).toContain("default-src 'self'");
		expect(csp).toContain("object-src 'none'");
		expect(csp).toContain("script-src 'self'");
		expect(
			csp!.split(';').find((directive) => directive.trim().startsWith('script-src '))
		).not.toContain('unsafe-inline');
		await expect(page.locator('html')).toHaveClass(/\bjs\b/);
		await expect(page.getByRole('button', { name: 'Copy setup terminal command' })).toBeVisible();
		await page.evaluate(() => document.fonts.ready);
		await page.waitForLoadState('networkidle');
		expect(violations).toEqual([]);
	});

	test('serves a target-aware robots.txt and sitemap.xml', async ({ request }) => {
		const robots = await request.get(`${LANDING}robots.txt`);
		expect(robots.ok()).toBe(true);
		const robotsBody = await robots.text();
		expect(robotsBody).toContain('User-agent: *');
		expect(robotsBody).toContain(`Sitemap: ${targetOrigin(BASE)}${BASE}/sitemap.xml`);

		const sitemap = await request.get(`${LANDING}sitemap.xml`);
		expect(sitemap.ok()).toBe(true);
		expect(sitemap.headers()['content-type']).toContain('xml');
		const sitemapBody = await sitemap.text();
		expect(sitemapBody).toContain(`<loc>${CANONICAL}</loc>`);
	});
});

test.describe('sticky header', () => {
	test('stays stuck at the top after a deep scroll', async ({ page }) => {
		await page.goto(LANDING);
		const header = page.getByRole('banner');
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
		await expect(header).toBeVisible();
		const box = await header.boundingBox();
		expect(box).not.toBeNull();
		expect(box!.y).toBeGreaterThanOrEqual(-1);
		expect(box!.y).toBeLessThanOrEqual(1);
		expect(await header.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
		// The brand stays reachable while stuck.
		await expect(page.getByRole('link', { name: 'Mistral Review', exact: true })).toBeVisible();
	});

	test('anchor navigation lands clear of the stuck header', async ({ page }, testInfo) => {
		await page.goto(LANDING);
		await page.evaluate(() => document.fonts.ready.then(() => undefined));
		const mobile = testInfo.project.name.startsWith('mobile');
		const menu = page.getByRole('button', { name: 'Menu' });
		const nav = page.getByRole('navigation', { name: 'Main' });
		for (const [name, id] of [
			['Example', 'example'],
			['How it runs', 'path'],
			['Setup', 'setup'],
			['Cost', 'cost'],
			['FAQ', 'faq']
		] as const) {
			if (mobile) await menu.click();
			await nav.getByRole('link', { name, exact: true }).click();
			await settleScroll(page);
			// The menu closes on navigation, without offset on the target.
			if (mobile) await expect(menu).toHaveAttribute('aria-expanded', 'false');
			await expectClearOfStickyHeader(page, `#${id}`);
		}
	});

	test('direct hash URLs land clear of the stuck header', async ({ browser }, testInfo) => {
		// A fresh context and page per hash: a real first visit to the direct
		// URL, with a cold cache and no re-scrolling. The asserted position is
		// the one the browser itself computes on load, once the fonts have
		// swapped in and the layout has settled.
		for (const id of ['example', 'path', 'setup', 'cost', 'faq'] as const) {
			const context = await browser.newContext({ ...testInfo.project.use });
			try {
				const page = await context.newPage();
				await page.goto(`${LANDING}#${id}`);
				await page.evaluate(() => document.fonts.ready.then(() => undefined));
				await settleScroll(page);
				expect(new URL(page.url()).hash).toBe(`#${id}`);
				await expectClearOfStickyHeader(page, `#${id}`);
			} finally {
				await context.close();
			}
		}
	});

	test('skip link lands the main content clear of the header', async ({ page }, testInfo) => {
		await page.goto(LANDING);
		// WebKit follows the Safari default: Option+Tab is its full-keyboard-access
		// modifier (see the keyboard navigation test above).
		const tabKey = testInfo.project.name.includes('webkit') ? 'Alt+Tab' : 'Tab';
		await page.keyboard.press(tabKey);
		const skip = page.getByRole('link', { name: 'Skip to content' });
		await expect(skip).toBeFocused();
		const skipBox = await skip.boundingBox();
		expect(skipBox).not.toBeNull();
		expect(skipBox!.y).toBeGreaterThanOrEqual(0);
		await page.keyboard.press('Enter');
		await expect(page.locator('#main')).toBeFocused();
		await expectClearOfStickyHeader(page, '#main');
	});

	test('the brand link returns to the very top', async ({ page }) => {
		await page.goto(LANDING);
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await page.getByRole('link', { name: 'Mistral Review', exact: true }).click();
		await settleScroll(page);
		expect(await page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1);
		const header = await page.getByRole('banner').boundingBox();
		expect(header).not.toBeNull();
		expect(header!.y).toBeLessThanOrEqual(1);
	});

	test('mobile menu stays reachable after a deep scroll', async ({ page }, testInfo) => {
		await page.goto(LANDING);
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		const menu = page.getByRole('button', { name: 'Menu' });
		const nav = page.getByRole('navigation', { name: 'Main' });
		if (!testInfo.project.name.startsWith('mobile')) {
			// Wide screens keep the links visible in the stuck header.
			await expect(menu).toBeHidden();
			await expect(nav).toBeVisible();
			return;
		}
		await expect(menu).toBeVisible();
		await menu.click();
		await expect(nav).toBeVisible();
		// Navigation closes the menu and lands clear of the compact header.
		await nav.getByRole('link', { name: 'Setup', exact: true }).click();
		await settleScroll(page);
		await expect(menu).toHaveAttribute('aria-expanded', 'false');
		await expect(nav).toBeHidden();
		await expectClearOfStickyHeader(page, '#setup');
	});

	test('stays usable on short screens', async ({ page }) => {
		await page.setViewportSize({ width: 740, height: 360 });
		await page.goto(LANDING);
		const box = await page.getByRole('banner').boundingBox();
		expect(box).not.toBeNull();
		// The compact header keeps a small footprint on short viewports.
		expect(box!.height).toBeLessThanOrEqual(64);
		// The open menu scrolls inside the stuck header: its last link stays
		// reachable instead of being pushed out of the viewport.
		await page.getByRole('button', { name: 'Menu' }).click();
		const nav = page.getByRole('navigation', { name: 'Main' });
		await expect(nav).toBeVisible();
		await nav.evaluate((el) => (el.scrollTop = el.scrollHeight));
		const last = await page.getByRole('link', { name: 'Source code', exact: true }).boundingBox();
		expect(last).not.toBeNull();
		expect(last!.y).toBeGreaterThanOrEqual(0);
		expect(last!.y + last!.height).toBeLessThanOrEqual(360);
	});
});

test.describe('analytics (disabled build — no PUBLIC_CLARITY_PROJECT_ID)', () => {
	test('emits no Clarity script tag and keeps the CSP strict', async ({ page }) => {
		await page.goto(LANDING);
		// No Clarity loader: neither the consent bootstrap nor the vendor tag.
		await expect(page.locator('script[src*="clarity"]')).toHaveCount(0);
		// The prerendered CSP does not mention any Clarity origin.
		const csp = await page
			.locator('meta[http-equiv="content-security-policy" i]')
			.getAttribute('content');
		expect(csp).not.toBeNull();
		expect(csp).not.toContain('clarity.ms');
		// The strict default directives are unchanged.
		expect(csp).toContain("default-src 'self'");
		expect(csp).toContain("script-src 'self'");
		expect(csp).toContain("object-src 'none'");
		expect(csp).not.toContain('unsafe-eval');
	});

	test('sends no third-party request, even when Clarity endpoints are blocked', async ({
		page
	}) => {
		const requests: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		// Simulate an ad blocker: abort any Clarity request. The glob
		// `**clarity.ms**` (no slashes) matches ALL Clarity hosts including
		// www.clarity.ms — `**/clarity.ms/**` would NOT match it.
		const aborted: string[] = [];
		await page.route('**clarity.ms**', (route) => {
			aborted.push(route.request().url());
			return route.abort();
		});
		await page.goto(LANDING);
		await page.waitForLoadState('networkidle');
		for (const url of requests) {
			expect(url.startsWith(ORIGIN)).toBe(true);
		}
		// The page stays fully usable: copy buttons work.
		await expect(page.getByRole('button', { name: 'Copy setup terminal command' })).toBeVisible();
	});

	test('footer claims the page collects nothing when analytics is disabled', async ({ page }) => {
		await page.goto(LANDING);
		// Full normalized sentence comparison — not substring matching.
		// Protects the exact disabled-footer text including the "cookie and"
		// spacing (catches the "cookieand" typo).
		const legal = page.locator('.site-footer__legal');
		const rawText = await legal.textContent();
		expect(rawText).not.toBeNull();
		const normalized = rawText!.replace(/\s+/g, ' ').trim();

		const EXPECTED_DISABLED_FOOTER =
			'Independent project. Not affiliated with, endorsed by or supported by Mistral AI or GitHub. ' +
			'Code under Apache-2.0; the bundled fonts keep their own licenses. ' +
			'This page sets no cookie and collects nothing.';

		expect(normalized).toBe(EXPECTED_DISABLED_FOOTER);
		await expect(page.getByText(/Audience measurement/i)).toHaveCount(0);
	});
});
