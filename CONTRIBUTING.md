# Contributing

Thanks for your interest in contributing to the Mistral Review landing site.

## Workflow

1. Fork the repository and create a branch from `main`.
2. Make your change. Keep it focused: one concern per pull request.
3. Run the checks below and make sure they pass.
4. Open a pull request from your fork against `main`.

By contributing, you agree that your contributions are distributed under
the project's [Apache-2.0 license](LICENSE).

## Development setup

Prerequisites: Node.js `>=22.17` and pnpm (the version pinned by
`packageManager` in [package.json](package.json); enable it with
`corepack enable`).

```bash
pnpm install
pnpm dev        # http://localhost:5173/landing/
```

## Checks to run before opening a PR

```bash
pnpm format:check   # Prettier formatting
pnpm check          # svelte-kit sync + svelte-check type checking
pnpm build          # prerender the static site into build/
pnpm test:install   # once: install the Playwright Chromium browser
pnpm test           # Playwright tests (desktop + mobile projects)
```

Formatting follows [.prettierrc](.prettierrc): tabs, single quotes, no
trailing commas, print width 100. Run `pnpm format` before committing.

## Commit messages

Follow Conventional Commits: `<type>(<scope>): <description>` with a type
such as `feat`, `fix`, `refactor`, `docs`, `test`, or `chore`.

## Secrets and credentials

The site is static and collects nothing **by default**: do not add trackers,
cookies, API keys, or secrets of any kind. Every external URL lives in
`src/lib/links.ts`; keep it that way. When the maintainer enables the
optional Microsoft Clarity analytics at build time, the enabled behavior is
documented in the README "Analytics" section.

## Fonts and third-party assets

The Atkinson Hyperlegible fonts are third-party assets under the SIL Open
Font License 1.1; their license texts in `static/licenses/` must stay
distributed with the site. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
before adding, replacing, or modifying any font or artwork.

## Code of conduct

This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).
