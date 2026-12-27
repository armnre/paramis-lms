import { test } from "node:test";
import assert from "node:assert/strict";

delete process.env.FEATURE_RECORDING_ENABLED;
const features = await import("../../src/lib/features.ts");

test("class recording feature flag is disabled by default", () => {
  delete process.env.FEATURE_RECORDING_ENABLED;
  assert.equal(features.isRecordingFeatureEnabled(), false);
  assert.deepEqual(features.getPublicFeatureFlags(), { recording: false });
});

test("class recording feature flag can be enabled by environment", () => {
  process.env.FEATURE_RECORDING_ENABLED = "true";
  try {
    assert.equal(features.isRecordingFeatureEnabled(), true);
    assert.deepEqual(features.getPublicFeatureFlags(), { recording: true });
  } finally {
    delete process.env.FEATURE_RECORDING_ENABLED;
  }
});
