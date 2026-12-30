# Mistral Review — landing site

Static landing site for Mistral Review, built with SvelteKit (TypeScript, pnpm) and
`@sveltejs/adapter-static`, published as a GitHub Pages project site under `/landing/`.

Phase 2 scope (design integration): the design mockup created in `design/` by a
parallel workstream is integrated as native Svelte components — pixel art, local
fonts, windsock hero and path diagram, desktop and mobile compositions, copy
commands with a manual fallback, keyboard and no-JavaScript support. All content
is in English.

## Quick start

```sh
pnpm install
pnpm dev # http://localhost:5173/landing/
```

## Scripts

| Command             | Description                                            |
| ------------------- | ------------------------------------------------------ |
| `pnpm dev`          | Dev server, served from the `/landing/` base path      |
| `pnpm build`        | Prerender the static site into `build/`                |
| `pnpm preview`      | Serve the production build locally                     |
| `pnpm check`        | `svelte-kit sync` + `svelte-check` type checking       |
| `pnpm format`       | Format all files with Prettier                         |
| `pnpm format:check` | Check formatting without writing                       |
| `pnpm test`         | Playwright tests (desktop + mobile, Chromium + WebKit) |
| `pnpm test:install` | Install the Chromium browser used by Playwright        |

WebKit is also required for the full test matrix:
`pnpm exec playwright install webkit`.

## Project structure

- `vite.config.ts` — SvelteKit 3 configuration: `adapter-static` output into
  `build/` and `paths.base = '/landing'`.
- `src/lib/links.ts` — every external URL of the site, centralized so the
  migration to the `mistral-review` GitHub organization only requires editing
  this file. Also holds `released`, the single boolean that drives every
  release-dependent block (true since the first CLI release; there is
  deliberately no URL parameter to simulate either state).
- `src/lib/commands.ts` — the copyable install text shown on the site: the CLI
  commands (install scripts for Linux/macOS and Windows PowerShell, `setup`,
  `update`, `doctor`, `uninstall`) and the AI-agent install prompt, centralized
  the same way. `update` carries the `--release-version X.Y.Z` flag the CLI
  requires. The install-script and guide URLs live in `links.ts`; the commands
  and the prompt are composed from them. The setup section presents the two
  install methods (Terminal and AI agent) with equal visibility at the entry of
  the journey.
- `src/lib/mention.ts` — turns a GitHub App name into its bot handle.
- `src/lib/components/` — one component per page section (`Hero`, `Example`,
  `SecurityMode`, `Verdicts`, `Limits`, `Path`, `DataSheet`, `Setup`, `Cost`,
  `Faq`, `SiteHeader`, `SiteFooter`, `ReleaseStrip`) plus the shared ones
  (`CopyCommand`, `Comment`, `DiffBlock`, `Icon`, `IconSprite`, `ExternalLink`,
  `ReviewCard`, `AssistantPreview`, `BotMention`). Each component keeps its own
  layout styles; tokens, fonts and shared utilities live in `src/app.css`.
- `src/lib/assets/` — the pixel art and the fonts, imported so Vite rewrites
  their URLs with the `/landing` base path.
- `static/licenses/` — the SIL Open Font License texts of the bundled Atkinson
  fonts, copied into `build/licenses/`; see `THIRD_PARTY_NOTICES.md`.
- `src/routes/+page.svelte` — single landing page composing the sections.
- `tests/landing.spec.ts` + `playwright.config.ts` — Playwright tests run on
  four projects (desktop and mobile, Chromium and WebKit) against the
  production build served at `/landing/`.
- `.github/workflows/ci.yml` — verification on pushes to `main` and pull requests.
- `.github/workflows/deploy-pages.yml` — Pages publication, `workflow_dispatch` only.

## GitHub Pages

The app is built with `paths.base = '/landing'` (see `vite.config.ts`), so the
project site is served from `https://mistral-review.github.io/landing/`. The same
base path applies in dev, in preview and in the Playwright `webServer`.

Publication is manual only:

1. In the repository settings, set **Pages → Source** to **GitHub Actions** (one-time
   setup, required before the first dispatch).
2. Run the **Deploy GitHub Pages** workflow from the Actions tab
   (`workflow_dispatch`), **from the `main` branch**: the validation job refuses
   any other ref, so manual deployment is limited to `main`.
3. Type exactly `DEPLOY` in the `confirmation` input. Any other value fails the
   validation job and nothing is built or published.

The publish job re-runs formatting, type checks, tests and the build before
uploading the `build/` artifact. Optionally protect the `github-pages` environment
with required reviewers for a second human validation.

## Testing

`pnpm test` builds the site, serves it at `http://localhost:4173/landing/` and runs
the spec on four projects: `desktop` (Desktop Chrome), `mobile` (Pixel 7),
`desktop-webkit` (Desktop Safari) and `mobile-webkit` (Pixel 7 on WebKit).
Covered behaviors: first-screen content really inside the viewport, centralized
links and commands, the mandatory `--release-version` flag on `update`, demo
review links, no horizontal overflow, clipboard copy with confirmation,
manual-selection fallback when the clipboard is refused, keyboard focus
visibility, skip link, mobile menu (button, Escape, focus return), custom bot
mention, no external request and no leaked typed value, no asset error responses,
released state with release URL parameters ignored and no `noindex` robots meta, labelled focusable diff
regions, full readability without JavaScript, the two install methods of equal
visibility, and the exact AI-agent prompt (verbatim text, keyboard copy,
clipboard read-back, refused-clipboard selection fallback).

WebKit notes: Playwright WebKit follows the Safari default where plain Tab only
reaches form controls and scrollable regions, so the keyboard tests use
Option+Tab (`Alt+Tab`) there; and WebKit does not support clipboard permissions,
so the clipboard read-back is only asserted on Chromium.

## Conventions

- All site content, code comments and documentation are in English.
- No secrets, no key collection, no GitHub callback, no relay of pull request
  events: the site is fully static and makes no external request.
- `design/` is the local reference mockup, managed by a parallel workstream:
  do not edit, format, build or stage it (excluded in `.gitignore` and
  `.prettierignore`). The asset creation sources stay in `design/source/`.
- The CLI is distributed for Linux, macOS and Windows via GitHub Releases,
  GitHub Packages and user-space install scripts (`released = true` in
  `src/lib/links.ts`); the distribution interface is verified in `../cli`
  (`install.sh`, `install.ps1`, `docs/distribution.md`). Go-live is coordinated
  after the releases are published: until the branches merge, the `blob/main`
  links (license, notices, setup guide) resolve at merge time. The site keeps
  the reserve that the worker deploy uses `--from-disk`, experimental in the
  Mistral CLI, with its documented fallback (verified in `../cli/docs/limits.md`).
- Facts about Mistral pricing and platform prerequisites were checked on
  30 December 2026 against the official documentation linked from the site;
  they can change.

## License

The code of this site is licensed under [Apache-2.0](LICENSE). The bundled
fonts keep their own licenses: Atkinson Hyperlegible Next and Atkinson
Hyperlegible Mono are under the SIL Open Font License 1.1 (license texts in
[`static/licenses/`](static/licenses/), copied into `build/licenses/`), and the
Bourrasque display font and the pixel art are original project assets covered
by the project license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
for the full inventory; the site footer announces the same distinction.

- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md) — contributions are
  distributed under the same Apache-2.0 license.
- Security: [SECURITY.md](SECURITY.md) — report vulnerabilities privately
  through GitHub Private Vulnerability Reporting, never in public issues.
