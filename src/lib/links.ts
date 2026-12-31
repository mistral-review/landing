/**
 * Centralized external links and release state.
 *
 * Single source of truth for every outbound URL of the site, so the migration
 * to the mistral-review GitHub organization only requires editing this file.
 * All links are plain https URLs: the site is static and collects nothing by
 * default. When the maintainer enables the optional Microsoft Clarity
 * analytics at build time, the enabled behavior is documented in the README
 * "Analytics" section.
 */

const ORG = 'https://github.com/mistral-review';
const SOURCE = 'https://github.com/nathan-mittelette/mistral-review-workflow';
const MISTRAL_DOCS = 'https://docs.mistral.ai';
const LANDING_REPO = `${ORG}/landing`;

/**
 * Whether a CLI release is published. Drives every release-dependent block
 * (release strip, hero hint, setup notice). True since the first release;
 * flip back to false only if distribution is pulled. There is deliberately
 * no URL parameter to simulate either state.
 */
export const released = true;

export const links = {
	/** GitHub organization that hosts the project repositories. */
	org: ORG,
	/** Official project profiles, verified against the connected Buffer channels. */
	social: {
		x: 'https://x.com/mistralreview',
		linkedin: 'https://www.linkedin.com/company/mistral-review/',
		bluesky: 'https://bsky.app/profile/mistral-review.bsky.social'
	},
	/** Review workflow source (organization repository). */
	workflow: `${ORG}/workflow`,
	/** Go CLI source (organization repository). */
	cli: `${ORG}/cli`,
	/** This site's source (organization repository). */
	landing: LANDING_REPO,
	/**
	 * Code license of this site (Apache-2.0). The blob/main URLs resolve once
	 * the integration branch merges to main, like the site deployment itself.
	 */
	license: `${LANDING_REPO}/blob/main/LICENSE`,
	/**
	 * Third-party notices: the bundled fonts keep their own licenses
	 * (SIL Open Font License 1.1 for the Atkinson fonts).
	 */
	thirdPartyNotices: `${LANDING_REPO}/blob/main/THIRD_PARTY_NOTICES.md`,
	/** CLI binaries are distributed here (GitHub Releases). */
	cliReleases: `${ORG}/cli/releases`,
	/** Worker release archives are distributed here (GitHub Releases). */
	workflowReleases: `${ORG}/workflow/releases`,
	/**
	 * User-space install scripts of the CLI, served from the repository main
	 * branch; they download the published release. Verified in ../cli
	 * (install.sh, install.ps1, docs/distribution.md).
	 */
	installScriptShell: 'https://raw.githubusercontent.com/mistral-review/cli/main/install.sh',
	installScriptPowerShell: 'https://raw.githubusercontent.com/mistral-review/cli/main/install.ps1',
	/**
	 * Setup guide followed by the AI-agent install prompt. The file lives in
	 * ../cli (docs/provisioning.md); the blob/main URL resolves once the CLI
	 * work merges to main, like the license links — go-live is coordinated
	 * after the releases. Verified read-only in ../cli.
	 */
	provisioningGuide: 'https://github.com/mistral-review/cli/blob/main/docs/provisioning.md',
	/**
	 * Original source repository, home of the public demo pull request and
	 * the project issues. The "Read the source" and "Source code" calls to
	 * action point to the organization (links.org), as in the design mockup.
	 */
	sourceRepo: SOURCE,
	/** Real public pull request reviewed by the bot, in both modes. */
	demoPullRequest: `${SOURCE}/pull/1`,
	demoGeneralSummary: `${SOURCE}/pull/1#issuecomment-8196739895`,
	demoSecuritySummary: `${SOURCE}/pull/1#issuecomment-8197369261`,
	/** Inline finding on line 290 of test_workflow.py. */
	demoInlineFinding: `${SOURCE}/pull/1#discussion_r5089954225`,
	/**
	 * Documentation sections, verified read-only in ../cli and ../workflow.
	 * The blob/main URLs resolve once the branches merge, like the other
	 * blob/main links.
	 */
	docs: {
		/** Worker configuration: the release contract's environment variable contract. */
		configuration: `${ORG}/workflow/blob/main/docs/release-contract.md#environment-variable-contract`,
		/** CLI lifecycle sections of the provisioning guide. */
		update: `${ORG}/cli/blob/main/docs/provisioning.md#update`,
		doctor: `${ORG}/cli/blob/main/docs/provisioning.md#doctor`,
		uninstall: `${ORG}/cli/blob/main/docs/provisioning.md#uninstall`
	},
	/** Issue trackers of each repository. */
	support: {
		workflow: `${ORG}/workflow/issues`,
		cli: `${ORG}/cli/issues`,
		landing: `${ORG}/landing/issues`
	},
	/** Official Mistral documentation. Facts were checked on 30 December 2026. */
	mistralDocs: {
		studioPricing: `${MISTRAL_DOCS}/admin/billing-usage/studio-pricing`,
		spendingLimits: `${MISTRAL_DOCS}/admin/billing-usage/limits`,
		zeroDataRetention: `${MISTRAL_DOCS}/admin/monitor-comply/zero-data-retention`,
		/** Where a Mistral API key is created (Mistral Console, signed in). */
		apiKeys: 'https://console.mistral.ai/api-keys',
		/** Mistral CLI install and `mistral login` sign-in. */
		cliQuickstart: `${MISTRAL_DOCS}/studio/mistral-cli/quickstart`
	},
	/** Microsoft Privacy Statement, linked from the enabled-analytics footer. */
	microsoftPrivacyStatement: 'https://www.microsoft.com/privacy/privacystatement',
	issues: {
		deployment: `${SOURCE}/issues/3`,
		cli: `${SOURCE}/issues/4`,
		landing: `${SOURCE}/issues/5`
	}
} as const;
