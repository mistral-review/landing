<script lang="ts">
	import { links } from '#lib/links.ts';
</script>

<section class="faq" id="faq" aria-labelledby="faq-title">
	<div class="wrap faq__grid">
		<h2 id="faq-title">Fair questions</h2>
		<div class="faq__list">
			<details>
				<summary>Is this a Mistral product?</summary>
				<p>
					No. It is an independent project built on Mistral's public API and CLI. Mistral AI doesn't
					publish, endorse or support it.
				</p>
			</details>
			<details>
				<summary>Is my Mistral subscription enough?</summary>
				<p>
					Not by itself. The worker needs a managed deployment, which Mistral opens to organizations
					with pay-as-you-go or an Enterprise plan. You can turn on pay-as-you-go next to a Pro, Max
					or Team subscription.
				</p>
			</details>
			<details>
				<summary>Can it block a merge?</summary>
				<p>No. It writes comments. It never approves, rejects or merges a pull request.</p>
			</details>
			<details>
				<summary>Can it review without being asked?</summary>
				<p>
					Yes, if you turn it on during setup, once you have read what it costs. By default it waits
					for a mention, on the repositories you picked, from the people you allowed.
				</p>
			</details>
			<details>
				<summary>Why do I have to create my own GitHub App?</summary>
				<p>
					Because the owner of an App receives its events and can read the code it reaches. With
					your own App, that owner is you, and so is the private key.
				</p>
			</details>
			<details>
				<summary>How do I stop it?</summary>
				<p>
					Suspend the App on GitHub: no event leaves any more. Then
					<code>mistral-review uninstall</code> lists what is left to delete.
				</p>
			</details>
			<details>
				<summary>Does it work with GitLab?</summary>
				<p>No, only with pull requests on GitHub.</p>
			</details>
			<details>
				<summary>Where do I get help?</summary>
				<p>
					Run <code>mistral-review doctor</code> first. If that isn't enough, open an issue:
					<a href={links.support.cli}>on the CLI</a> for the installation,
					<a href={links.support.workflow}>on the workflow</a> for the reviews.
				</p>
			</details>
		</div>
	</div>
</section>

<style>
	.faq {
		padding-block: var(--section);
	}

	.faq__grid {
		display: grid;
		gap: 2rem;
	}

	.faq details {
		border-top: var(--dot) solid var(--ink);
	}

	.faq details:last-child {
		border-bottom: var(--dot) solid var(--ink);
	}

	.faq summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding-block: 1rem;
		font-size: 1.25rem;
		font-weight: 700;
		line-height: 1.4;
		list-style: none;
		cursor: pointer;
	}

	.faq summary::-webkit-details-marker {
		display: none;
	}

	.faq summary::after {
		content: '';
		flex: none;
		width: 20px;
		height: 20px;
		background:
			linear-gradient(currentColor 0 0) 50% 50% / 20px 4px no-repeat,
			linear-gradient(currentColor 0 0) 50% 50% / 4px 20px no-repeat;
	}

	.faq [open] summary::after {
		background: linear-gradient(currentColor 0 0) 50% 50% / 20px 4px no-repeat;
	}

	.faq details p {
		max-width: 40rem;
		padding-bottom: 1.25rem;
	}

	@media (min-width: 60rem) {
		.faq__grid {
			grid-template-columns: 22rem minmax(0, 1fr);
			gap: 4rem;
		}
	}
</style>
