# Remote state backend: Scaleway Object Storage (S3-compatible).
#
# This is a PARTIAL backend configuration. The bucket name is intentionally
# omitted here and MUST be supplied at init time:
#
#   tofu init -backend-config=bucket=your-preexisting-private-state-bucket
#
# The state bucket must already exist, be private, and be separate from the
# site bucket. See README.md for the secure bootstrap procedure.
#
# Credentials for the S3 backend are read from the standard AWS-style
# environment variables:
#   AWS_ACCESS_KEY_ID       (set to your SCW_ACCESS_KEY)
#   AWS_SECRET_ACCESS_KEY   (set to your SCW_SECRET_KEY)
#
# Locking is enabled via use_lockfile (requires OpenTofu >= 1.10, see
# versions.tf). Scaleway Object Storage supports S3 conditional writes
# (If-None-Match), providing native state locking without a separate
# DynamoDB-style lock table.

terraform {
  backend "s3" {
    # bucket                      = supplied at init via -backend-config=bucket=...
    key                         = "landing/infra/terraform.tfstate"
    region                      = "fr-par"
    endpoint                    = "https://s3.fr-par.scw.cloud"
    force_path_style            = true
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    use_lockfile                = true
  }
}
