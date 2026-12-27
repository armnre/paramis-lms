/**
 * Server-side feature flags.
 *
 * Class recording is implemented end-to-end but intentionally shipped disabled.
 * Re-enable later by setting FEATURE_RECORDING_ENABLED=true in the LMS environment
 * (no code change or database migration required).
 */
export function isRecordingFeatureEnabled(): boolean {
  return process.env.FEATURE_RECORDING_ENABLED === "true";
}

export interface PublicFeatureFlags {
  recording: boolean;
}

export function getPublicFeatureFlags(): PublicFeatureFlags {
  return { recording: isRecordingFeatureEnabled() };
}
