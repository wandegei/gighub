const SERVICE_TYPES = Object.freeze({
  PHYSICAL_OFFLINE: "physical_offline",
  DIGITAL_DELIVERABLE: "digital_deliverable",
  LIVE_ONE_TO_ONE: "live_one_to_one",
  OTHER_DIGITAL: "other_digital_service",
});

const PLATFORMS = new Set(["ios", "android", "web"]);

export function validateServiceClassification(service) {
  if (!service || !Object.values(SERVICE_TYPES).includes(service.service_delivery_type)) {
    return { valid: false, reason: "unsupported_service_type" };
  }

  if (service.service_delivery_type === SERVICE_TYPES.PHYSICAL_OFFLINE) {
    if (typeof service.delivery_location !== "string" || !service.delivery_location.trim()) {
      return { valid: false, reason: "physical_delivery_location_required" };
    }
  }

  if (service.service_delivery_type === SERVICE_TYPES.LIVE_ONE_TO_ONE) {
    const flags = ["is_live", "is_one_to_one", "is_recorded_or_replayable"];
    if (flags.some((key) => typeof service[key] !== "boolean")) {
      return { valid: false, reason: "live_session_flags_required" };
    }
  }

  return { valid: true };
}

/**
 * Conservative client-side policy hint only. The server must independently
 * validate listing snapshots, platform rules and provider/store transactions.
 */
export function resolvePaymentRoute({ platform, service, providerApproved = false }) {
  if (!PLATFORMS.has(platform)) return { route: "unavailable", reason: "unsupported_platform" };

  const validation = validateServiceClassification(service);
  if (!validation.valid) return { route: "unavailable", reason: validation.reason };

  switch (service.service_delivery_type) {
    case SERVICE_TYPES.PHYSICAL_OFFLINE:
      return providerApproved
        ? { route: "eversend" }
        : { route: "unavailable", reason: "provider_approval_required" };

    case SERVICE_TYPES.LIVE_ONE_TO_ONE: {
      const qualifies =
        service.is_live === true &&
        service.is_one_to_one === true &&
        service.is_recorded_or_replayable === false;

      if (qualifies && providerApproved) return { route: "eversend", exception: "live_one_to_one" };
      return { route: platform === "web" ? "external_policy_review" : "store_billing" };
    }

    case SERVICE_TYPES.DIGITAL_DELIVERABLE:
    case SERVICE_TYPES.OTHER_DIGITAL:
      return { route: platform === "web" ? "external_policy_review" : "store_billing" };

    default:
      return { route: "unavailable", reason: "unsupported_service_type" };
  }
}

export { SERVICE_TYPES };
