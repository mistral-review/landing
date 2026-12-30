terraform {
  # use_lockfile in the S3 backend requires OpenTofu >= 1.10.
  required_version = ">= 1.10.0"

  required_providers {
    # >= 2.70.0 required: scaleway_edge_services_plan was introduced in
    # v2.70.0 (feat(edge_services): add support for plan identity).
    # >= 2.84.0 recommended: fixes canceled-plan identity drift (#4098).
    scaleway = {
      source  = "scaleway/scaleway"
      version = ">= 2.70.0"
    }
  }
}
