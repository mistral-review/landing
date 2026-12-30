# ============================================================================
# Current IAM principal — looked up via the scaleway_iam_api_key data source
# ============================================================================
#
# The official Scaleway bucket policy documentation
# (https://www.scaleway.com/en/docs/object-storage/access-control/bucket-policies/)
# states that the only supported Principal formats for Version 2023-04-17 are:
#   { "SCW": "user_id:<USER_ID>" }
#   { "SCW": "application_id:<APPLICATION_ID>" }
#   "*" (everyone / anonymous)
# The "project_id:" prefix appears only in the deprecated 2012-10-17 examples
# and is NOT a documented principal for 2023-04-17 policies.
#
# We look up the current API key to determine whether it belongs to a user
# or an application, then use the matching principal format. The access_key
# is the public identifier (not the secret key); the data source schema
# deletes secret_key entirely, so no secret is read, stored, or output.
#
# access_key is a REQUIRED variable (fail-closed): the data source is always
# queried, and a precondition on the bucket policy below verifies that the
# looked-up principal is non-empty and well-formed before any apply proceeds.

data "scaleway_iam_api_key" "current" {
  access_key = var.access_key
}

locals {
  # Build the admin principal string from the looked-up API key.
  # An API key belongs to exactly one of: a user or an application.
  # If both are empty the result is "user_id:" (invalid) — caught by the
  # bucket policy precondition below, failing the plan before any apply.
  admin_principal = (
    data.scaleway_iam_api_key.current.application_id != ""
    ? "application_id:${data.scaleway_iam_api_key.current.application_id}"
    : "user_id:${data.scaleway_iam_api_key.current.user_id}"
  )
}

# ============================================================================
# Object Storage bucket — static site origin
# ============================================================================

resource "scaleway_object_bucket" "site" {
  name       = var.site_bucket_name
  region     = var.region
  project_id = var.project_id != "" ? var.project_id : null

  tags = var.tags

  # The bucket itself stays private. Public read is granted per-object
  # via the bucket policy below (required for the S3 website endpoint
  # that Edge Services uses as origin when is_website = true).
}

resource "scaleway_object_bucket_website_configuration" "site" {
  bucket     = scaleway_object_bucket.site.name
  project_id = var.project_id != "" ? var.project_id : null

  index_document {
    suffix = var.index_document
  }

  # error_document is only set when var.error_document is non-empty.
  # The SvelteKit build (adapter-static, fallback: undefined) does not
  # generate a 404.html, so the default is to omit the error document.
  dynamic "error_document" {
    for_each = var.error_document != "" ? [var.error_document] : []
    content {
      key = error_document.value
    }
  }
}

# Bucket policy (Scaleway format 2023-04-17).
#
# IMPORTANT: with Version 2023-04-17, Scaleway Object Storage uses an
# implicit-deny model. Per the official documentation:
#   "With the 2023-04-17 version, only actions explicitly allowed by the
#    bucket policy are permitted, if the principal is also allowed by an
#    IAM policy. Deny statements are therefore useless."
# Any action not explicitly allowed by this policy is denied for ALL
# principals — including the IAM user/application running OpenTofu.
# The only exception is the Organization owner, who retains inherent
# rights to create and edit bucket policies.
#
# Supported actions (verified against the official Scaleway docs:
#   - https://www.scaleway.com/en/docs/object-storage/access-control/bucket-policies/
#   - https://www.scaleway.com/en/docs/object-storage/reference-content/s3-iam-permissions-equivalence/
# )
#
# Actions NOT valid in bucket policies (controlled by IAM alone):
#   - s3:CreateBucket          — bucket must exist before a policy attaches
#   - s3:GetBucketPolicy       — policy management is IAM-scoped, not
#   - s3:PutBucketPolicy         subject to bucket policy implicit deny
#   - s3:DeleteBucketPolicy      (otherwise no one could ever fix a policy)
#
# This policy has three statements:
#   1. AllowPublicReadObjects — public s3:GetObject on objects only, the
#      minimum needed for the S3 website endpoint to serve files.
#      Anonymous principals can read objects but cannot list the bucket
#      or write/delete anything.
#   2. AllowAdminPrincipalBucket — documented bucket-level S3 actions for
#      the current IAM principal (looked up via scaleway_iam_api_key).
#   3. AllowAdminPrincipalObjects — documented object-level S3 actions
#      (GetObject, PutObject, DeleteObject) for CI file sync.
resource "scaleway_object_bucket_policy" "site" {
  bucket     = scaleway_object_bucket.site.name
  project_id = var.project_id != "" ? var.project_id : null

  policy = jsonencode({
    Version = "2023-04-17"
    Id      = "SiteBucketPolicy"
    Statement = [
      {
        Sid       = "AllowPublicReadObjects"
        Effect    = "Allow"
        Principal = "*"
        Action    = ["s3:GetObject"]
        Resource  = ["${scaleway_object_bucket.site.name}/*"]
      },
      {
        Sid    = "AllowAdminPrincipalBucket"
        Effect = "Allow"
        Principal = {
          SCW = local.admin_principal
        }
        # Bucket-level actions from the official Scaleway supported list.
        # Covers: provider bucket read/refresh (ListBucket, GetBucketLocation,
        # GetBucketAcl, GetBucketVersioning, GetBucketTagging), provider
        # website config management (GetBucketWebsite, PutBucketWebsite,
        # DeleteBucketWebsite), provider tagging/versioning updates
        # (PutBucketTagging, PutBucketVersioning), CI sync listing
        # (ListBucket), and bucket deletion on destroy (DeleteBucket).
        Action = [
          "s3:ListBucket",
          "s3:GetBucketLocation",
          "s3:GetBucketAcl",
          "s3:GetBucketWebsite",
          "s3:PutBucketWebsite",
          "s3:DeleteBucketWebsite",
          "s3:GetBucketVersioning",
          "s3:PutBucketVersioning",
          "s3:GetBucketTagging",
          "s3:PutBucketTagging",
          "s3:DeleteBucket",
        ]
        Resource = [scaleway_object_bucket.site.name]
      },
      {
        Sid    = "AllowAdminPrincipalObjects"
        Effect = "Allow"
        Principal = {
          SCW = local.admin_principal
        }
        # Object-level actions from the official Scaleway supported list.
        # Covers: CI file sync (PutObject, DeleteObject, GetObject) and
        # provider object reads.
        Action = [
          "s3:GetObject",
          "s3:PutObject",
          "s3:DeleteObject",
        ]
        Resource = ["${scaleway_object_bucket.site.name}/*"]
      },
    ]
  })

  lifecycle {
    # Fail closed: verify the looked-up principal is well-formed before
    # any apply proceeds. If the access_key is invalid, or the API key is
    # not associated with a user or application, admin_principal would be
    # "user_id:" (empty UUID) — an invalid principal that would produce a
    # broken bucket policy and lock out the admin.
    precondition {
      condition = can(regex(
        "^(user_id|application_id):[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
        local.admin_principal
      ))
      error_message = "The looked-up IAM principal ('${local.admin_principal}') is empty or malformed. Expected 'user_id:<UUID>' or 'application_id:<UUID>'. Verify that TF_VAR_access_key / access_key is a valid Scaleway access key associated with an IAM user or application. This configuration fails closed to prevent the 2023-04-17 implicit-deny model from locking out the admin."
    }
  }
}

# ============================================================================
# Edge Services pipeline — CDN + TLS + cache in front of the bucket
# ============================================================================

resource "scaleway_edge_services_pipeline" "main" {
  name        = var.pipeline_name
  description = "Edge Services pipeline for the Mistral Review landing site (static Object Storage origin)."
  project_id  = var.project_id != "" ? var.project_id : null
}

# --- Backend stage: S3 origin (the site bucket) ---

resource "scaleway_edge_services_backend_stage" "main" {
  pipeline_id = scaleway_edge_services_pipeline.main.id
  project_id  = var.project_id != "" ? var.project_id : null

  s3_backend_config {
    bucket_name   = scaleway_object_bucket.site.name
    bucket_region = var.region
    is_website    = true
  }
}

# --- Cache stage: CDN caching in front of the backend ---

resource "scaleway_edge_services_cache_stage" "main" {
  pipeline_id      = scaleway_edge_services_pipeline.main.id
  project_id       = var.project_id != "" ? var.project_id : null
  backend_stage_id = scaleway_edge_services_backend_stage.main.id
  fallback_ttl     = var.cache_fallback_ttl
  include_cookies  = false
}

# --- TLS stage: managed Let's Encrypt certificate ---

resource "scaleway_edge_services_tls_stage" "main" {
  pipeline_id         = scaleway_edge_services_pipeline.main.id
  project_id          = var.project_id != "" ? var.project_id : null
  cache_stage_id      = scaleway_edge_services_cache_stage.main.id
  managed_certificate = true
}

# --- DNS stage: attach the apex FQDN to the pipeline ---
#
# Only the apex domain is attached. No "www" subdomain is included because:
#   - no DNS record exists for www.mistral-review.com
#   - attaching an FQDN without a matching DNS record risks managed
#     Let's Encrypt certificate provisioning failures for that FQDN
resource "scaleway_edge_services_dns_stage" "main" {
  pipeline_id  = scaleway_edge_services_pipeline.main.id
  project_id   = var.project_id != "" ? var.project_id : null
  tls_stage_id = scaleway_edge_services_tls_stage.main.id

  fqdns = [var.domain_name]
}

# --- Head stage: activate the pipeline (without it, no traffic is served) ---

resource "scaleway_edge_services_head_stage" "main" {
  pipeline_id   = scaleway_edge_services_pipeline.main.id
  head_stage_id = scaleway_edge_services_dns_stage.main.id
}
