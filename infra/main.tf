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
# implicit-deny model. Any action not explicitly allowed by this policy is
# denied for ALL principals, including the IAM user/application running
# OpenTofu — even if that principal has broad IAM permission sets.
# The only exception is the Organization owner.
#
# This policy therefore has two statements:
#   1. AllowPublicReadObjects — public s3:GetObject on objects only, the
#      minimum needed for the S3 website endpoint to serve files.
#   2. AllowProjectAdmin — full s3:* for the project that owns the bucket,
#      so the IAM principal running OpenTofu (and the CI sync workflow)
#      retains ListBucket, PutObject, DeleteObject, PutBucketPolicy, etc.
#      Without this statement the first apply would lock out all subsequent
#      applies and file syncs.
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
        Sid    = "AllowProjectAdmin"
        Effect = "Allow"
        Principal = {
          SCW = "project_id:${scaleway_object_bucket.site.project_id}"
        }
        Action = ["s3:*"]
        Resource = [
          scaleway_object_bucket.site.name,
          "${scaleway_object_bucket.site.name}/*",
        ]
      },
    ]
  })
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
