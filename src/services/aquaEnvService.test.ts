import { describe, expect, it, vi } from "vitest";
import { createAquaEnvService } from "./aquaEnvService";

// Mocked transport only: nothing here reaches the real backend.
const transport = (responses: {
  get?: object;
  put?: object;
  delete?: object;
  post?: object;
}) => ({
  get: vi.fn().mockResolvedValue(responses.get ?? {}),
  put: vi.fn().mockResolvedValue(responses.put ?? {}),
  delete: vi.fn().mockResolvedValue(responses.delete ?? {}),
  post: vi.fn().mockResolvedValue(responses.post ?? {}),
});

const VARIABLE = {
  key: "SMTP_PASSWORD",
  secret: true,
  value: "••••abcd",
  readable: true,
  inEffect: true,
  description: "",
  updatedBy: null,
  createdAt: null,
  updatedAt: null,
};

describe("aquaEnvService", () => {
  it("reveal sends the password in the body and keeps only well-formed rows", async () => {
    const t = transport({
      post: {
        data: {
          success: true,
          data: [
            { key: "SMTP_PASSWORD", value: "fixture-secret", readable: true },
            { key: "BROKEN", value: null, readable: false },
            { value: "no key" },
          ],
        },
      },
    });
    const result = await createAquaEnvService(t).reveal("pw");
    expect(t.post).toHaveBeenCalledWith("/env/reveal", { password: "pw" });
    expect(result.data).toEqual([
      { key: "SMTP_PASSWORD", value: "fixture-secret", readable: true },
      { key: "BROKEN", value: null, readable: false },
    ]);
  });

  it("reveal passes the server's refusal through", async () => {
    const t = transport({
      post: {
        error: "That password is not right.",
        status: 403,
        code: "WRONG_PASSWORD",
      },
    });
    const result = await createAquaEnvService(t).reveal("bad");
    expect(result).toEqual({
      error: "That password is not right.",
      status: 403,
      code: "WRONG_PASSWORD",
    });
  });

  it("lists variables and status", async () => {
    const t = transport({
      get: {
        data: {
          success: true,
          data: [VARIABLE],
          status: { keyConfigured: true, lastLoad: null },
        },
      },
    });
    const result = await createAquaEnvService(t).list();
    expect(t.get).toHaveBeenCalledWith("/env");
    expect(result.data?.variables).toHaveLength(1);
    expect(result.data?.status.keyConfigured).toBe(true);
  });

  it("lists server-only variables separately, skipping stored keys", async () => {
    const t = transport({
      get: {
        data: {
          success: true,
          data: [VARIABLE],
          server: [
            { ...VARIABLE, key: "SMTP_PASSWORD" },
            { ...VARIABLE, key: "SERVER_TOKEN", source: "server" },
            { ...VARIABLE, key: "AQUA_ENV_ENCRYPTION_KEY", withheld: true },
          ],
          status: { keyConfigured: true, lastLoad: null },
        },
      },
    });
    const result = await createAquaEnvService(t).list();
    expect(
      result.data?.server.map((v) => [v.key, v.source, !!v.withheld]),
    ).toEqual([
      ["SERVER_TOKEN", "server", false],
      ["AQUA_ENV_ENCRYPTION_KEY", "server", true],
    ]);
    expect(result.data?.variables[0].source).toBeUndefined();
  });

  it("URL-encodes the key and sends the value only in the body", async () => {
    const t = transport({
      put: { data: { success: true, data: VARIABLE, restartNote: "Restart" } },
    });
    const service = createAquaEnvService(t);
    const result = await service.save("A B/C", { value: " v\n" });
    expect(t.put).toHaveBeenCalledWith("/env/A%20B%2FC", { value: " v\n" });
    expect(result.data?.restartNote).toBe("Restart");
  });

  it("passes a description-only edit through without a value", async () => {
    const t = transport({
      put: { data: { success: true, data: VARIABLE, restartNote: "" } },
    });
    await createAquaEnvService(t).save("SMTP_PASSWORD", { description: "x" });
    expect(t.put.mock.calls[0][1]).toEqual({ description: "x" });
  });

  it("returns the server message, status and code on errors", async () => {
    const t = transport({
      put: {
        error: "The variable was created at the same time; retry.",
        status: 409,
        code: "CONFLICT",
      },
    });
    const result = await createAquaEnvService(t).save("A", { value: "1" });
    expect(result).toEqual({
      error: "The variable was created at the same time; retry.",
      status: 409,
      code: "CONFLICT",
    });
  });

  it("reports the delete fallback", async () => {
    const t = transport({
      delete: {
        data: {
          success: true,
          data: { key: "SMTP_HOST", secret: false, fallback: "server-env" },
          restartNote: "Restart",
        },
      },
    });
    const result = await createAquaEnvService(t).remove("SMTP_HOST");
    expect(t.delete).toHaveBeenCalledWith("/env/SMTP_HOST");
    expect(result.data).toEqual({
      key: "SMTP_HOST",
      fallback: "server-env",
      restartNote: "Restart",
    });
  });

  it("probes permissions without writing (invalid key → 400 when allowed)", async () => {
    const allowed = transport({
      get: { data: { data: [] } },
      put: { error: "bad key", status: 400, code: "INVALID_KEY" },
    });
    const service = createAquaEnvService(allowed);
    expect(await service.probeRead()).toBe(true);
    expect(await service.probeManage()).toBe(true);
    expect(allowed.put).toHaveBeenCalledWith("/env/__probe", {});

    const denied = transport({
      get: { error: "Insufficient permission", status: 403 },
      put: { error: "Insufficient permission", status: 403 },
    });
    const deniedService = createAquaEnvService(denied);
    expect(await deniedService.probeRead()).toBe(false);
    expect(await deniedService.probeManage()).toBe(false);
  });
});
