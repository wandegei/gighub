import test from "node:test";
import assert from "node:assert/strict";
import { resolvePaymentRoute, validateServiceClassification, SERVICE_TYPES } from "../src/lib/servicePayments.js";

test("physical/offline gigs require a location and approved Eversend account", () => {
  const service = { service_delivery_type: SERVICE_TYPES.PHYSICAL_OFFLINE, delivery_location: "Kampala" };
  assert.deepEqual(resolvePaymentRoute({ platform: "android", service }), {
    route: "unavailable", reason: "provider_approval_required"
  });
  assert.deepEqual(resolvePaymentRoute({ platform: "ios", service, providerApproved: true }), { route: "eversend" });
  assert.equal(validateServiceClassification({ service_delivery_type: SERVICE_TYPES.PHYSICAL_OFFLINE }).valid, false);
});

test("eligible live one-to-one unrecorded sessions may use approved external payment", () => {
  const service = {
    service_delivery_type: SERVICE_TYPES.LIVE_ONE_TO_ONE,
    is_live: true,
    is_one_to_one: true,
    is_recorded_or_replayable: false,
  };
  assert.deepEqual(resolvePaymentRoute({ platform: "ios", service, providerApproved: true }), {
    route: "eversend", exception: "live_one_to_one"
  });
  assert.deepEqual(resolvePaymentRoute({ platform: "android", service, providerApproved: true }), {
    route: "eversend", exception: "live_one_to_one"
  });
});

test("group, recorded or non-live sessions do not receive the one-to-one exception", () => {
  for (const overrides of [
    { is_live: false },
    { is_one_to_one: false },
    { is_recorded_or_replayable: true },
  ]) {
    const service = {
      service_delivery_type: SERVICE_TYPES.LIVE_ONE_TO_ONE,
      is_live: true,
      is_one_to_one: true,
      is_recorded_or_replayable: false,
      ...overrides,
    };
    assert.deepEqual(resolvePaymentRoute({ platform: "ios", service, providerApproved: true }), {
      route: "store_billing"
    });
  }
});

test("digital deliverables and other digital services default to store billing in native apps", () => {
  for (const type of [SERVICE_TYPES.DIGITAL_DELIVERABLE, SERVICE_TYPES.OTHER_DIGITAL]) {
    assert.deepEqual(resolvePaymentRoute({
      platform: "android",
      service: { service_delivery_type: type },
      providerApproved: true,
    }), { route: "store_billing" });
  }
});

test("unknown platforms and malformed session flags fail closed", () => {
  assert.equal(resolvePaymentRoute({
    platform: "windows",
    service: { service_delivery_type: SERVICE_TYPES.OTHER_DIGITAL },
  }).route, "unavailable");
  assert.equal(resolvePaymentRoute({
    platform: "ios",
    service: { service_delivery_type: SERVICE_TYPES.LIVE_ONE_TO_ONE, is_live: true },
  }).route, "unavailable");
});
