import { describe, expect, it, vi } from "vitest";
import { createProductArService } from "./productArService";

const transport = () => ({
  get: vi.fn().mockResolvedValue({ data: { data: { revision: 1 } } }),
  post: vi.fn().mockResolvedValue({ data: { data: [{ accepted: true }] } }),
  put: vi.fn().mockResolvedValue({ data: { data: { revision: 2 } } }),
  delete: vi.fn().mockResolvedValue({ data: { data: { revision: 3 } } }),
  postForm: vi.fn().mockResolvedValue({ data: { data: { revision: 4 } } }),
});
type Fake = ReturnType<typeof transport>;
const make = (fake: Fake) =>
  createProductArService(
    fake as unknown as Parameters<typeof createProductArService>[0],
  );

describe("productArService", () => {
  it("sends the revision with every write", async () => {
    const fake = transport();
    const service = make(fake);
    await service.save("p1", 7, { enabled: true });
    expect(fake.put).toHaveBeenCalledWith("product-ar/p1", {
      revision: 7,
      enabled: true,
    });
    await service.removeAsset("p1", 8, "usdz");
    expect(fake.delete).toHaveBeenCalledWith(
      "product-ar/p1/assets/usdz?revision=8",
    );
    await service.review("p1", 9, "rejected", "Wrong colour");
    expect(fake.post).toHaveBeenCalledWith("product-ar/p1/review", {
      revision: 9,
      decision: "rejected",
      note: "Wrong colour",
    });
  });

  it("uploads only the chosen file as form data", async () => {
    const fake = transport();
    const file = new File(["x"], "model.glb");
    await make(fake).upload("p1", 2, { glb: file });
    const [endpoint, form] = fake.postForm.mock.calls[0];
    expect(endpoint).toBe("product-ar/p1/assets");
    expect(form.get("revision")).toBe("2");
    expect([...form.keys()]).toEqual(["revision", "glb"]);
  });

  it("passes on the server's message and code", async () => {
    const fake = transport();
    fake.put.mockResolvedValue({
      error: "Changed by someone else",
      status: 409,
      code: "AR_REVISION_CONFLICT",
    });
    expect(await make(fake).save("p1", 1, {})).toEqual({
      error: "Changed by someone else",
      status: 409,
      code: "AR_REVISION_CONFLICT",
    });
  });

  it("reports an unexpected answer instead of crashing", async () => {
    const fake = transport();
    fake.get.mockResolvedValue({ data: {} } as never);
    expect((await make(fake).overview()).error).toBeTruthy();
  });
});
