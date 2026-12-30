# Scaleway provider configuration.
#
# Credentials are read from the environment:
#   SCW_ACCESS_KEY            - Scaleway IAM access key
#   SCW_SECRET_KEY            - Scaleway IAM secret key
#   SCW_DEFAULT_PROJECT_ID    - Scaleway project ID
#   SCW_DEFAULT_ORGANIZATION_ID (optional) - Scaleway organization ID
#
# Do not hard-code credentials in this file.

provider "scaleway" {
  region = var.region
  zone   = var.zone

  # project_id and organization_id are read from SCW_DEFAULT_PROJECT_ID
  # and SCW_DEFAULT_ORGANIZATION_ID environment variables by default.
  # They can be overridden here if needed:
  # project_id       = var.project_id
  # organization_id  = var.organization_id
}
