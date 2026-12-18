import { describe, it, expect } from "vitest";
import {
	clearSsoSession,
	migrateSettings,
	resolveProvisioningBaseUrl,
	DEFAULT_SSO_ENVIRONMENT,
	type ProvisioningSettings,
} from "./provisioning";

const DEVBRAIN = "https://devbrain.brolli.ai";

/** A saved settings object: SSO signed in, plus manual-token fields that the migration must never touch. */
function saved(ssoEnvironment: string, provisioningBaseUrlOverride = "") {
	return {
		remoteUrl: "https://github.com/Knowello-Brain/knowello-brain.git",
		token: "manual-token",
		ssoEnvironment,
		provisioningBaseUrlOverride,
		ssoSessionToken: "session",
		ssoTenantStatus: "member",
		ssoTenantId: "tenant-id",
		ssoTenantDisplayName: "Knowello",
		ssoCachedGitToken: "git-token",
		ssoCachedGitTokenExpiresAt: "2026-12-18T01:00:00Z",
		ssoCachedRemoteUrl: "https://github.com/Knowello-Brain/knowello-brain.git",
		ssoCachedRepoFullName: "Knowello-Brain/knowello-brain",
	};
}

function expectSignedOut(s: ProvisioningSettings) {
	expect(s.ssoSessionToken).toBeNull();
	expect(s.ssoTenantStatus).toBeNull();
	expect(s.ssoTenantId).toBeNull();
	expect(s.ssoTenantDisplayName).toBeNull();
	expect(s.ssoCachedGitToken).toBeNull();
	expect(s.ssoCachedGitTokenExpiresAt).toBeNull();
	expect(s.ssoCachedRemoteUrl).toBeNull();
	expect(s.ssoCachedRepoFullName).toBeNull();
}

describe("provisioning environment", () => {
	it("a new install talks to devbrain", () => {
		expect(resolveProvisioningBaseUrl({ ssoEnvironment: DEFAULT_SSO_ENVIRONMENT, provisioningBaseUrlOverride: "" })).toBe(DEVBRAIN);
	});

	it("a custom environment with no URL falls back to devbrain", () => {
		expect(resolveProvisioningBaseUrl({ ssoEnvironment: "custom", provisioningBaseUrlOverride: "  " })).toBe(DEVBRAIN);
	});

	it("a custom environment uses its URL", () => {
		expect(resolveProvisioningBaseUrl({ ssoEnvironment: "custom", provisioningBaseUrlOverride: " http://localhost:8080 " })).toBe("http://localhost:8080");
	});
});

describe("migrateSettings", () => {
	it("moves a saved 'production' setting to devbrain and signs the user out", () => {
		const s = saved("production");
		expect(migrateSettings(s)).toEqual({ changed: true, clearedSession: true });
		expect(s.ssoEnvironment).toBe("development");
		expect(resolveProvisioningBaseUrl(s)).toBe(DEVBRAIN);
		expectSignedOut(s);
	});

	it("keeps the manual token and remote URL", () => {
		const s = saved("production");
		migrateSettings(s);
		expect(s.remoteUrl).toBe("https://github.com/Knowello-Brain/knowello-brain.git");
		expect(s.token).toBe("manual-token");
	});

	it("reports no cleared session for a manual-token user who never signed in", () => {
		const s = saved("production");
		clearSsoSession(s);
		expect(migrateSettings(s)).toEqual({ changed: true, clearedSession: false });
		expect(s.ssoEnvironment).toBe("development");
	});

	it("treats custom with a blank URL (it used to mean production) as production", () => {
		const s = saved("custom", "  ");
		expect(migrateSettings(s)).toEqual({ changed: true, clearedSession: true });
		expect(s.ssoEnvironment).toBe("development");
		expectSignedOut(s);
	});

	it("treats an unknown saved environment as production", () => {
		const s = saved("staging");
		expect(migrateSettings(s).changed).toBe(true);
		expect(s.ssoEnvironment).toBe("development");
		expectSignedOut(s);
	});

	it.each([
		["development", ""],
		["custom", "http://localhost:8080"],
	])("leaves '%s' alone, still signed in", (env, url) => {
		const s = saved(env, url);
		const before = { ...s };
		expect(migrateSettings(s)).toEqual({ changed: false, clearedSession: false });
		expect(s).toEqual(before);
	});

	it("changes nothing when run again", () => {
		const s = saved("production");
		migrateSettings(s);
		const after = { ...s };
		expect(migrateSettings(s).changed).toBe(false);
		expect(s).toEqual(after);
	});
});
