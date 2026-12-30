# Landing Infrastructure — Scaleway Edge Services + Object Storage

OpenTofu configuration for serving the Mistral Review landing site through
Scaleway Edge Services (CDN + managed TLS) with a private Object Storage
bucket as the static site origin.

## Architecture

```
https://mistral-review.com
        │
        ▼
┌─────────────────────────────────────────┐
│  Scaleway DNS (existing zone)           │
│  apex ALIAS → pipeline default FQDN     │
└──────────────────┬──────────────────────┘
                   │
        ▼
┌─────────────────────────────────────────┐
│  Edge Services Pipeline                 │
│  ┌──────┐  ┌─────┐  ┌───────┐  ┌─────┐ │
│  │ DNS  │─▶│ TLS │─▶│ Cache │─▶│ S3  │ │
│  │stage │  │stage│  │ stage │  │backend│ │
│  └──────┘  └─────┘  └───────┘  └──┬──┘ │
│  (head stage activates pipeline)   │    │
└────────────────────────────────────┼────┘
                                     │
                          ▼
              ┌──────────────────────┐
              │  Object Storage      │
              │  bucket (private)    │
              │  website config:     │
              │  index.html / 404.html│
              └──────────────────────┘
```

- **Bucket**: private, website configuration enabled (`index.html` + `404.html`).
  Bucket policy grants `s3:GetObject` on objects only — no listing, no writes.
- **Pipeline chain**: DNS stage → TLS stage (managed Let's Encrypt cert) →
  Cache stage (fallback TTL 3600s) → Backend stage (S3 website origin).
- **Head stage**: activates the pipeline; without it no traffic is served.
- **DNS**: the existing zone for `mistral-review.com` is looked up read-only
  via `scaleway_domain_zone` data source. Only the apex `ALIAS` record is
  managed; all other records are preserved. No zone is created.

## Prerequisites

- [OpenTofu](https://opentofu.org/) `>= 1.8.0`
- A Scaleway account with:
  - The domain `mistral-review.com` already registered and its DNS zone
    active (NS: `ns0.dom.scw.cloud` / `ns1.dom.scw.cloud`).
  - A **pre-existing, private** Object Storage bucket dedicated to Terraform
    state (separate from the site bucket). See [State bootstrap](#state-bootstrap).
- IAM permissions (see [IAM scope](#iam-scope)).

## Credentials

Export the following environment variables before running any command:

```bash
export SCW_ACCESS_KEY="<your-access-key>"
export SCW_SECRET_KEY="<your-secret-key>"
export SCW_DEFAULT_PROJECT_ID="<your-project-id>"
# Optional, depending on your IAM setup:
export SCW_DEFAULT_ORGANIZATION_ID="<your-organization-id>"

# For the S3 backend (remote state), the AWS-style variables must also be set:
export AWS_ACCESS_KEY_ID="$SCW_ACCESS_KEY"
export AWS_SECRET_ACCESS_KEY="$SCW_SECRET_KEY"
```

Never commit credentials. `terraform.tfvars` is git-ignored.

## Setup

```bash
cd landing/infra

# 1. Copy and edit variables
cp terraform.tfvars.example terraform.tfvars
#    Edit terraform.tfvars: set site_bucket_name (globally unique).

# 2. Initialise with the remote state backend.
#    The state bucket name is supplied here (partial backend config):
tofu init -backend-config=bucket=your-preexisting-private-state-bucket

# 3. Validate and plan
tofu fmt -check
tofu validate
tofu plan

# 4. Apply (creates bucket, pipeline, stages, and the apex ALIAS record)
tofu apply
```

### Offline validation (no cloud access needed)

```bash
tofu init -backend=false
tofu fmt -check
tofu validate
tofu test
```

## State bootstrap

The S3 backend uses **partial configuration**: the bucket name is not in the
code. It must be supplied at `init` time via `-backend-config=bucket=...`.

**One-time secure bootstrap** (performed manually, outside OpenTofu):

1. Create a dedicated, **private** Object Storage bucket for state, e.g.
   `mistral-review-tfstate`, in `fr-par`. Do NOT enable versioning publicly
   and do NOT set any public ACL.
2. Apply a bucket policy that restricts access to the IAM principal used by
   OpenTofu only (no `Principal: "*"`).
3. Enable the `use_lockfile` flag (already set in `backend.tf`). Scaleway
   Object Storage supports conditional writes since May 2026, providing
   native state locking — no separate lock table needed.
4. Run `tofu init -backend-config=bucket=mistral-review-tfstate`.

**Locking / concurrency**: `use_lockfile = true` in `backend.tf` uses S3
conditional writes for state locking. Only one `tofu apply` can run at a
time against the same state.

## IAM scope

The Scaleway IAM application/user running OpenTofu needs the following
permission sets scoped to the target project:

| Permission set | Purpose |
|---|---|
| `ObjectStorageFullAccess` | Create/configure the site bucket, website config, bucket policy |
| `EdgeServicesFullAccess` | Create pipeline and all stages (DNS, TLS, cache, backend, head) |
| `DomainFullAccess` (or `DomainDNSFullAccess`) | Read the existing DNS zone, create/update the apex ALIAS record |

For the **state bucket only**, a separate restrictive policy is recommended:
read/write on the state bucket prefix only, no access to other buckets.

## Cutover constraints

- **DNS propagation**: after `tofu apply` creates the apex ALIAS record, DNS
  resolvers may cache the old record for up to the previous TTL. Lower the
  TTL on existing apex records **before** cutover if a fast rollback is needed.
- **TLS certificate provisioning**: the managed Let's Encrypt certificate is
  issued after the DNS stage is active and the domain resolves to the
  pipeline. HTTPS may be unavailable for a few minutes after apply.
- **Origin exposure**: the S3 website endpoint (`bucket_website_endpoint`
  output) is directly accessible. Do not share it publicly; all traffic
  should go through Edge Services. The bucket policy prevents listing and
  writing but objects are world-readable (required for static hosting).
- **No zone creation**: this configuration assumes the DNS zone already
  exists. If `data.scaleway_domain_zone.existing` fails, verify the domain
  and subdomain values in `terraform.tfvars`.
- **Site files**: this configuration does NOT upload site files. The CI/CD
  workflow (managed separately) is responsible for syncing the `build/`
  output to the bucket.

## Outputs

| Output | Description |
|---|---|
| `site_bucket` | Name of the site bucket |
| `pipeline_id` | Edge Services pipeline ID |
| `site_url` | Public HTTPS URL (`https://mistral-review.com`) |
| `pipeline_default_fqdn` | Default FQDN of the pipeline (ALIAS target) |
| `bucket_website_endpoint` | Direct S3 website endpoint (do not share) |
| `dns_zone_id` | ID of the looked-up existing DNS zone |

## Files

| File | Purpose |
|---|---|
| `versions.tf` | OpenTofu + provider version constraints |
| `providers.tf` | Scaleway provider configuration |
| `backend.tf` | S3 remote state (partial config) |
| `variables.tf` | Input variables |
| `main.tf` | Bucket, pipeline, and all Edge Services stages |
| `dns.tf` | DNS zone data source + apex ALIAS record |
| `outputs.tf` | Stack outputs |
| `tests/infra.tftest.hcl` | Offline tests with mocked provider |
| `terraform.tfvars.example` | Example variable values |
