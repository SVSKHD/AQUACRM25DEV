import { describe, expect, it, vi } from "vitest";
import { createMetaConnectionService } from "./metaConnectionService";
import {
  callbackMessage,
  connectionState,
  normalizeMetaStatus,
} from "../utils/metaConnection";

// Mocked transport only: nothing here reaches the real backend or Meta.
const transport = (responses: { get?: object; post?: object }) => ({
  get: vi.fn().mockResolvedValue(responses.get ?? {}),
  post: vi.fn().mockResolvedValue(responses.post ?? {}),
});

const STATUS = {
  platform: "instagram",
  ready: true,
  missing: [],
  problems: [],
  appId: "1103576422713910",
  configuredAccountId: "17841448664063890",
  configuredUsername: "aquakart.co.in",
  tokenStored: true,
  currentTokenFingerprint: "abc123def456",
  restartRequired: false,
  connection: {
    accountId: "17841448664063890",
    username: "aquakart.co.in",
    tokenType: "SYSTEM_USER",
    expiresAt: null,
    neverExpires: true,
    scopes: ["instagram_basic", "instagram_content_publish"],
    tokenFingerprint: "abc123def456",
    lastCheckedAt: "2026-12-07T10:00:00.000Z",
    lastCheckOk: true,
    lastSuccessAt: "2026-12-07T10:00:00.000Z",
  },
};

describe("metaConnectionService", () => {
  it("loads the status and asks for the authorize URL as JSON", async () => {
    const t = transport({
      get: { data: { success: true, status: STATUS } },
    });
    const service = createMetaConnectionService(t);
    const status = await service.status();
    expect(t.get).toHaveBeenCalledWith("social/meta/status?platform=instagram");
    expect(status.data?.connection?.neverExpires).toBe(true);

    const u = transport({
      get: {
        data: {
          authorizeUrl:
            "https://www.facebook.com/v26.0/dialog/oauth?client_id=1&state=x",
        },
      },
    });
    const url = await createMetaConnectionService(u).authorizeUrl(
      "https://admin.aquakart.co.in",
    );
    expect(u.get.mock.calls[0][0]).toContain("format=json");
    expect(u.get.mock.calls[0][0]).toContain(
      "returnTo=https%3A%2F%2Fadmin.aquakart.co.in",
    );
    expect(url.data).toMatch(/^https:\/\/www\.facebook\.com\//);

    const odd = transport({
      get: { data: { authorizeUrl: "https://evil.example" } },
    });
    expect(
      (await createMetaConnectionService(odd).authorizeUrl("x")).error,
    ).toBeTruthy();
  });

  it("passes errors through without throwing", async () => {
    const t = transport({
      post: { error: "No token", status: 409, code: "NOT_CONNECTED" },
    });
    const result = await createMetaConnectionService(t).test();
    expect(t.post).toHaveBeenCalledWith("social/meta/test", {
      platform: "instagram",
    });
    expect(result).toMatchObject({ status: 409, code: "NOT_CONNECTED" });
  });
});

describe("metaConnection utils", () => {
  it("derives the connection state", () => {
    const status = normalizeMetaStatus(STATUS)!;
    expect(connectionState(status)).toBe("connected");
    expect(connectionState({ ...status, ready: false })).toBe("setup_needed");
    expect(connectionState({ ...status, tokenStored: false })).toBe(
      "not_connected",
    );
    expect(
      connectionState({ ...status, currentTokenFingerprint: "other" }),
    ).toBe("unchecked");
    expect(
      connectionState({
        ...status,
        connection: { ...status.connection!, lastCheckOk: false },
      }),
    ).toBe("check_failed");
    expect(connectionState({ ...status, connection: null })).toBe("unchecked");
  });

  it("explains callback reasons, with a fallback", () => {
    expect(callbackMessage("replayed_state")).toMatch(/already used/);
    expect(callbackMessage("wrong_account")).toMatch(/Instagram account/);
    expect(callbackMessage("nonsense")).toMatch(/went wrong/);
    expect(callbackMessage(null)).toMatch(/went wrong/);
  });
});
