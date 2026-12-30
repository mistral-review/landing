terraform {
  # use_lockfile in the S3 backend requires OpenTofu >= 1.10.
  required_version = ">= 1.10.0"

  required_providers {
    scaleway = {
      source  = "scaleway/scaleway"
      version = ">= 2.60.0"
    }
  }
}
