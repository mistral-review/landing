<script lang="ts">
	import logo from '#lib/assets/art/logo.svg';
	import { links } from '#lib/links.ts';
	import { trackSourceLinkClick } from '#lib/services/clarity.service.ts';

	let open = $state(false);
	let menuButton = $state<HTMLButtonElement | null>(null);

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && open) {
			open = false;
			menuButton?.focus();
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

<header class="site-header">
	<div class="wrap site-header__inner">
		<a class="brand" href="#top">
			<img src={logo} alt="" width="32" height="32" />
			<span>Mistral Review</span>
		</a>
		<button
			bind:this={menuButton}
			class="menu-button"
			type="button"
			aria-expanded={open}
			aria-controls="site-nav"
			onclick={() => (open = !open)}
		>
			<svg class="icon menu-button__open" aria-hidden="true"><use href="#menu"></use></svg>
			<svg class="icon menu-button__close" aria-hidden="true"><use href="#close"></use></svg>
			<span>Menu</span>
		</button>
		<nav id="site-nav" class="site-nav" aria-label="Main">
			<ul>
				<li><a href="#example" onclick={() => (open = false)}>Example</a></li>
				<li><a href="#path" onclick={() => (open = false)}>How it runs</a></li>
				<li><a href="#setup" onclick={() => (open = false)}>Setup</a></li>
				<li><a href="#cost" onclick={() => (open = false)}>Cost</a></li>
				<li><a href="#faq" onclick={() => (open = false)}>FAQ</a></li>
				<li>
					<a
						class="site-nav__source"
						href={links.org}
						onclick={() => {
							open = false;
							trackSourceLinkClick('header');
						}}
					>
						Source code<svg class="icon" aria-hidden="true"><use href="#external"></use></svg>
					</a>
				</li>
			</ul>
		</nav>
	</div>
</header>

<style>
	/* Sticky is a progressive enhancement: without JavaScript the header stays
	   in flow, so the always-expanded navigation remains reachable on short
	   screens. The background reuses the page tokens (opaque, theme-aware) and
	   the hairline separates the stuck header from the content scrolling under
	   it without shifting the layout. */
	:global(.js) .site-header {
		position: sticky;
		top: 0;
		z-index: 5; /* above the hero art (1-2), below the skip link (10) */
		background: var(--ivory);
		box-shadow: 0 1px 0 var(--sand);
	}

	.site-header__inner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1.5rem;
		padding-block: 1rem;
	}

	/* Short screens: keep the stuck header compact. */
	@media (max-height: 32rem) {
		.site-header__inner {
			padding-block: 0.5rem;
		}
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font: 400 2rem/2rem var(--display);
		text-decoration: none;
		white-space: nowrap;
	}

	.menu-button {
		display: none;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		padding: 0 0.5rem;
		border: 0;
		background: none;
		color: inherit;
		font: 700 1.125rem/1 var(--body);
		cursor: pointer;
	}

	.menu-button[aria-expanded='false'] .menu-button__close,
	.menu-button[aria-expanded='true'] .menu-button__open {
		display: none;
	}

	.site-nav ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.75rem;
	}

	.site-nav a {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		text-decoration-color: transparent;
	}

	.site-nav a:hover,
	.site-nav__source {
		text-decoration-color: currentColor;
	}

	@media (max-width: 27rem) {
		.brand {
			gap: 0.5rem;
		}
		.menu-button span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}

	@media (max-width: 59.99rem) {
		/* Without JavaScript the links stay visible and the button stays hidden. */
		:global(.js) .menu-button {
			display: inline-flex;
		}
		.site-nav {
			flex-basis: 100%;
		}
		:global(.js) .menu-button[aria-expanded='false'] + .site-nav {
			display: none;
		}
		:global(.js) .site-nav ul {
			flex-direction: column;
			gap: 0;
			padding-block: 0.5rem 1rem;
		}
		:global(.js) .site-nav a {
			min-height: 3rem;
			font-size: 1.25rem;
		}
		/* On short screens the open menu scrolls inside the stuck header
		   instead of pushing its last links out of reach. */
		:global(.js) .menu-button[aria-expanded='true'] + .site-nav {
			max-height: calc(100vh - 5rem);
			max-height: calc(100dvh - 5rem);
			overflow-y: auto;
		}
	}
</style>
