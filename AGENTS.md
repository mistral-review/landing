# AGENTS.md

Static landing site for Mistral Review: SvelteKit (TypeScript) with
`@sveltejs/adapter-static`, packaged with pnpm, published as a GitHub Pages
project site under the `/landing/` base path.

## Commands

- `pnpm install`: install dependencies (Node `>=22.17`, pnpm pinned by
  `packageManager` in `package.json`).
- `pnpm dev`: dev server on <http://localhost:5173/landing/>.
- `pnpm format` / `pnpm format:check`: format / verify formatting with
  Prettier. Run `pnpm format` before committing.
- `pnpm check`: `svelte-kit sync` + `svelte-check` type checking.
- `pnpm build`: prerender the static site into `build/`.
- `pnpm test`: Playwright tests (`tests/landing.spec.ts`, desktop + mobile
  projects). Run `pnpm test:install` once to install Chromium.

## Repository layout

- `src/routes/`: pages and layouts (`+page.svelte`, `+layout.svelte`).
- `src/lib/`: shared modules — `links.ts` (every external URL),
  `commands.ts` (CLI commands shown on the site), `components/`,
  `assets/` (art and fonts).
- `src/app.css`: global styles and the `@font-face` declarations.
- `static/`: files copied verbatim into the build, including
  `static/licenses/` (OFL license texts of the bundled fonts).
- `tests/`: Playwright specs.

## Rules

- Formatting follows `.prettierrc`: tabs, single quotes, no trailing
  commas, print width 100. CI runs `pnpm format:check`.
- Every external URL lives in `src/lib/links.ts` and every CLI command
  shown on the site in `src/lib/commands.ts`: edit those files, not the
  components.
- The site is static and collects nothing: do not add trackers, cookies,
  API keys, or secrets of any kind.
- Governance files (`LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`,
  `CODE_OF_CONDUCT.md`, `THIRD_PARTY_NOTICES.md`, `.github/`) are
  maintainer-managed; propose changes through a pull request, and see
  [CONTRIBUTING.md](CONTRIBUTING.md) for the checks to run.

## Fonts and third-party notices

- Bourrasque (`src/lib/assets/fonts/bourrasque.woff2`) is an original pixel
  font created for this project and is covered by the project license.
- Atkinson Hyperlegible Next and Atkinson Hyperlegible Mono are
  third-party fonts under the SIL Open Font License 1.1. Their license
  texts must stay distributed with the site in `static/licenses/` (copied
  into `build/licenses/` at build time). Do not modify, subset, or rename
  these font files without complying with the OFL (reserved font names).
- See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the full
  inventory before adding, replacing, or modifying any font or artwork.
