/**
 * Which brain-provisioning service the plugin talks to.
 *
 * devbrain.brolli.ai is the only live deployment. The production one
 * (brain.brolli.ai) is retired (2026-12-18), so a saved setting that pointed
 * at it is moved to devbrain by migrateSettings(). "custom" is the escape
 * hatch for a local instance (provisioningBaseUrlOverride).
 *
 * Kept free of the `obsidian` import so vitest can load it.
 */

export type SsoEnvironment = "development" | "custom";

export const DEFAULT_SSO_ENVIRONMENT: SsoEnvironment = "development";

const DEVBRAIN_URL = "https://devbrain.brolli.ai";

/** The settings fields this module reads or resets. */
export interface ProvisioningSettings {
	/** string, not SsoEnvironment: saved data can hold a removed value ("production"). */
	ssoEnvironment: string;
	provisioningBaseUrlOverride: string;
	ssoSessionToken: string | null;
	ssoTenantStatus: string | null;
	ssoTenantId: string | null;
	ssoTenantDisplayName: string | null;
	ssoCachedGitToken: string | null;
	ssoCachedGitTokenExpiresAt: string | null;
	ssoCachedRemoteUrl: string | null;
	ssoCachedRepoFullName: string | null;
}

export function resolveProvisioningBaseUrl(s: Pick<ProvisioningSettings, "ssoEnvironment" | "provisioningBaseUrlOverride">): string {
	if (s.ssoEnvironment === "custom") {
		return s.provisioningBaseUrlOverride.trim() || DEVBRAIN_URL;
	}
	return DEVBRAIN_URL;
}

/** Signs out of SSO: the one place that lists the session/tenant/cached-token fields. Leaves the environment and manual credentials alone. */
export function clearSsoSession(s: ProvisioningSettings): void {
	s.ssoSessionToken = null;
	s.ssoTenantStatus = null;
	s.ssoTenantId = null;
	s.ssoTenantDisplayName = null;
	s.ssoCachedGitToken = null;
	s.ssoCachedGitTokenExpiresAt = null;
	s.ssoCachedRemoteUrl = null;
	s.ssoCachedRepoFullName = null;
}

/**
 * Moves settings that pointed at the retired production service to the
 * default, and signs the user out: that session and tenant came from the
 * other service, so they must not be sent to devbrain. The user signs in
 * again once. "Pointed at production" = any saved environment other than
 * development/custom, or custom with a blank URL (which used to fall back to
 * production).
 */
export function migrateSettings(s: ProvisioningSettings): { changed: boolean; clearedSession: boolean } {
	const live =
		s.ssoEnvironment === "development" ||
		(s.ssoEnvironment === "custom" && s.provisioningBaseUrlOverride.trim() !== "");
	if (live) {
		return { changed: false, clearedSession: false };
	}
	const clearedSession = s.ssoSessionToken !== null;
	s.ssoEnvironment = DEFAULT_SSO_ENVIRONMENT;
	clearSsoSession(s);
	return { changed: true, clearedSession };
}
