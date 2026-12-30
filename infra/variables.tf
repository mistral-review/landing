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
