# Security Policy

## Supported versions

Security fixes land on the `main` branch and are published with the next
site deployment. The site is a static GitHub Pages project site under
`/landing/` (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## Reporting a vulnerability

Report security issues privately through **GitHub Private Vulnerability
Reporting**:

<https://github.com/mistral-review/landing/security/advisories/new>

This opens a private advisory visible only to you and the maintainers.
**Do not** report vulnerabilities in public issues, discussions, or pull
requests.

Note: a repository administrator must enable Private Vulnerability
Reporting in the repository settings for this channel to accept reports.

## What to include

- A description of the issue and its potential impact.
- Steps to reproduce or a proof of concept (for example a crafted URL).
- The affected page or component and the commit SHA you tested.

## What not to include

- **Never paste real credentials, API keys, tokens, or personal data.**
  The site is static and collects nothing **by default**, so no secret
  should ever appear in it; if you find one, report it privately as
  described above. When the maintainer enables the optional Microsoft
  Clarity analytics at build time, the enabled behavior is documented in
  the README "Analytics" section.
- Do not include other users' data.

## Response

This project is maintained on a best-effort basis: there is no guaranteed
response time and no service-level agreement. The maintainers investigate
valid reports and coordinate the fix and its disclosure with you through
the private advisory.
