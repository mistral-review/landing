variable "region" {
  description = "Scaleway region for all resources."
  type        = string
  default     = "fr-par"
}

variable "zone" {
  description = "Scaleway availability zone (used by the provider for zonal resources)."
  type        = string
  default     = "fr-par-1"
}

variable "project_id" {
  description = "Scaleway project ID. Falls back to SCW_DEFAULT_PROJECT_ID env var when empty."
  type        = string
  default     = ""
}

variable "application_id" {
  description = <<-EOT
    UUID of the Scaleway IAM application that runs OpenTofu and the CI
    file sync. Used directly as the admin principal of the bucket policy
    admin statements, in the documented format
    "application_id:<APPLICATION_ID>" — no IAM API key lookup is
    performed, so the IAM application needs no permission on the IAM API.

    REQUIRED (fail-closed): the default is an empty string, which always
    fails the validations below, so no plan or apply can succeed without
    an explicit, well-formed UUID. Without it the bucket policy cannot
    include admin statements, and the 2023-04-17 implicit-deny model
    would lock the IAM application out of all non-GetObject S3 actions
    on the bucket.

    Set via TF_VAR_application_id (the deploy workflow maps it from the
    SCW_APPLICATION_ID repository variable), or directly in
    terraform.tfvars. This is a public identifier, not a secret: it is
    embedded in the bucket policy, which is readable through the
    Scaleway API. Never commit the real value — terraform.tfvars is
    git-ignored.
  EOT
  type        = string
  default     = ""
  nullable    = false

  validation {
    condition     = length(var.application_id) > 0
    error_message = "application_id must be a non-empty string. Set TF_VAR_application_id from the SCW_APPLICATION_ID repository variable or add application_id to terraform.tfvars. This configuration fails closed: without a valid application_id the bucket policy cannot grant admin actions and the IAM application would be locked out by the 2023-04-17 implicit-deny model."
  }

  validation {
    condition = can(regex(
      "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$",
      var.application_id
    ))
    error_message = "application_id must be a valid UUID (8-4-4-4-12 hexadecimal digits, e.g. \"11111111-2222-3333-4444-555555555555\"), the identifier of the Scaleway IAM application running OpenTofu. Found: \"${var.application_id}\"."
  }
}

variable "site_bucket_name" {
  description = "Name of the Object Storage bucket that will host the static site files. Must be globally unique across all Scaleway Object Storage. Defaults to a deterministic name derived from the project; override if already taken."
  type        = string
  default     = "mistral-review-landing"
}

variable "domain_name" {
  description = "Apex domain name already registered with Scaleway Domains (e.g. \"mistral-review.com\"). No zone will be created; the existing zone is looked up via data source."
  type        = string
  default     = "mistral-review.com"
}

variable "domain_zone_subdomain" {
  description = <<-EOT
    Subdomain (zone name) used to look up the existing DNS zone via the
    scaleway_domain_zone data source. Use "" (empty string) for the apex zone
    of domain_name. Adjust if your zone is registered under a different
    subdomain label.
  EOT
  type        = string
  default     = ""
}

variable "pipeline_name" {
  description = "Name of the Edge Services pipeline."
  type        = string
  default     = "mistral-review-landing"
}

variable "edge_services_plan_name" {
  description = <<-EOT
    Name of the Scaleway Edge Services pricing plan to subscribe the project
    to. The plan subscription is a prerequisite for creating any pipeline:
    without an active plan the API rejects pipeline creation with
    "a plan must be subscribed before creating a pipeline".

    Default is "starter" — the lowest-cost tier, which includes a fixed
    number of pipelines and egress cache data but NO WAF requests and no
    paid add-ons. Accepted values (validated against the provider enum):
    "starter", "professional", "advanced".
    See https://www.scaleway.com/en/docs/edge-services/reference-content/pricing/
    for the current plan matrix.

    IMPORTANT — existing subscriptions: this resource is declarative. If a
    DIFFERENT plan is already active on the project (e.g. subscribed
    manually via the console), applying this configuration will switch the
    project to var.edge_services_plan_name. To adopt an existing
    subscription instead of changing it, import it first:

      tofu import scaleway_edge_services_plan.main <project_id>/<plan_name>

    The resource uses lifecycle.precondition to fail loudly when the plan
    name is empty, and prevent_destroy to guard against accidental
    subscription cancellation.
  EOT
  type        = string
  default     = "starter"
  nullable    = false

  validation {
    condition     = length(trimspace(var.edge_services_plan_name)) > 0
    error_message = "edge_services_plan_name must be a non-empty string (e.g. \"starter\", \"professional\", \"advanced\"). An empty plan name would fail at apply time with an opaque API error."
  }

  validation {
    condition     = contains(["starter", "professional", "advanced"], var.edge_services_plan_name)
    error_message = "edge_services_plan_name must be one of the plan names accepted by the Scaleway Edge Services API: \"starter\", \"professional\", or \"advanced\". Found: \"${var.edge_services_plan_name}\". The provider rejects any other value with 'expected name to be one of [\"starter\" \"professional\" \"advanced\"]'."
  }
}

variable "cache_fallback_ttl" {
  description = "Default cache TTL in seconds when the origin does not send a Cache-Control header."
  type        = number
  default     = 3600
}

variable "index_document" {
  description = "Object key served as the directory index (root document)."
  type        = string
  default     = "index.html"
}

variable "error_document" {
  description = <<-EOT
    Object key served for 4xx/5xx errors. Leave empty (default) to disable
    the error document — Scaleway Object Storage then returns its default
    XML error page.

    The SvelteKit build (adapter-static with fallback: undefined and
    strict: true) does NOT generate a 404.html by default. Only set this
    variable if you have added a custom error page to the SvelteKit app
    (e.g. a prerendered /404.html route) and the build output contains it.
  EOT
  type        = string
  default     = ""
}

variable "tags" {
  description = "Tags applied to all resources that support them."
  type        = map(string)
  default = {
    project    = "mistral-review"
    component  = "landing"
    managed-by = "opentofu"
  }
}
