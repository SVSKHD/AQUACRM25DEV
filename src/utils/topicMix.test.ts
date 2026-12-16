import { describe, expect, it, vi } from "vitest";
import {
  allocate,
  focusLabelFor,
  idFromLabel,
  keywordsFromText,
  normalizeBoardTopicMix,
  sequence,
  slotPlan,
  validateTopicMix,
  type TopicMixSettings,
} from "./topicMix";
import { normalizeSocialPost } from "./socialPosts";
import { createSocialPostsService } from "../services/socialPostsService";

const mix = (): TopicMixSettings => ({
  enabled: true,
  groups: [
    {
      id: "softeners-filters",
      label: "Softeners and filters",
      weight: 70,
      brief: "",
      keywords: ["softener"],
    },
    {
      id: "ro",
      label: "RO purifiers",
      weight: 30,
      brief: "",
      keywords: ["ro"],
    },
  ],
});
const slots = [{ name: "morning" }, { name: "afternoon" }, { name: "evening" }];

describe("topic mix", () => {
  it("splits 3 daily slots 70/30 as 2 softener/filter blogs and 1 RO, spread out", () => {
    expect(allocate([70, 30], 3)).toEqual([2, 1]);
    expect(sequence([2, 1])).toEqual([0, 1, 0]);
    expect(slotPlan(mix(), slots).map((p) => p.group?.id)).toEqual([
      "softeners-filters",
      "ro",
      "softeners-filters",
    ]);
  });

  it("gives no focus when the mix is off or every share is 0", () => {
    expect(slotPlan({ ...mix(), enabled: false }, slots)[0].group).toBeNull();
    expect(slotPlan(undefined, slots)[1].group).toBeNull();
    const zero = mix();
    zero.groups.forEach((g) => (g.weight = 0));
    expect(slotPlan(zero, slots)[2].group).toBeNull();
  });

  it("validates with the server's field paths", () => {
    expect(validateTopicMix(mix())).toEqual({});
    const bad = mix();
    bad.groups[1].id = "softeners-filters";
    bad.groups[0].weight = 0;
    bad.groups[1].weight = 0;
    bad.groups[0].label = "x";
    bad.groups[0].keywords = ["a"];
    const errors = validateTopicMix(bad);
    expect(errors["topicMix.groups.1.id"]).toBeTruthy();
    expect(errors["topicMix.groups.0.label"]).toBeTruthy();
    expect(errors["topicMix.groups.0.keywords"]).toBeTruthy();
    expect(errors["topicMix.groups"]).toMatch(/above 0/);
  });

  it("reads keywords and makes unique ids", () => {
    expect(keywordsFromText(" Softener, sand filter,,softener , RO")).toEqual([
      "softener",
      "sand filter",
      "ro",
    ]);
    expect(idFromLabel("Water heaters!", [])).toBe("water-heaters");
    expect(idFromLabel("RO", ["ro"])).toBe("ro-2");
    expect(idFromLabel("123", [])).toBe("focus");
  });

  it("labels board jobs from their focus or the slot plan", () => {
    const board = normalizeBoardTopicMix({
      groups: [
        { id: "softeners-filters", label: "Softeners", weight: 70 },
        { id: "ro", label: "RO", weight: 30 },
      ],
      plan: [
        { slot: "morning", focus: "softeners-filters" },
        { slot: "afternoon", focus: "ro" },
      ],
    });
    expect(normalizeBoardTopicMix(null)).toBeNull();
    expect(
      focusLabelFor(board, { focus: null, slot: "afternoon", kind: "slot" }),
    ).toBe("RO");
    expect(
      focusLabelFor(board, { focus: "ro", slot: "morning", kind: "slot" }),
    ).toBe("RO");
    expect(
      focusLabelFor(board, { focus: null, slot: "buffer-1", kind: "buffer" }),
    ).toBeNull();
    expect(
      focusLabelFor(null, { focus: "ro", slot: null, kind: "slot" }),
    ).toBeNull();
  });
});

describe("Story tick", () => {
  it("reads storyOnPublish as true, false or null", () => {
    const base = {
      postId: "p",
      title: "t",
      platforms: [],
      status: "draft",
      revision: "r",
    };
    expect(
      normalizeSocialPost({ ...base, storyOnPublish: false })?.storyOnPublish,
    ).toBe(false);
    expect(
      normalizeSocialPost({ ...base, storyOnPublish: true })?.storyOnPublish,
    ).toBe(true);
    expect(
      normalizeSocialPost({ ...base, storyOnPublish: "yes" })?.storyOnPublish,
    ).toBeNull();
  });

  it("saves the tick with PUT /social-posts/:id/story-option", async () => {
    const put = vi.fn().mockResolvedValue({
      data: {
        post: {
          postId: "p1",
          title: "t",
          platforms: [],
          status: "approved",
          revision: "r",
          storyOnPublish: false,
        },
      },
    });
    const service = createSocialPostsService({
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      put,
      delete: vi.fn(),
    });
    const result = await service.setStoryOption("p1", false);
    expect(put).toHaveBeenCalledWith("/social-posts/p1/story-option", {
      enabled: false,
    });
    expect(result.data?.storyOnPublish).toBe(false);
    await service.setStoryOption("p1", null);
    expect(put).toHaveBeenLastCalledWith("/social-posts/p1/story-option", {
      enabled: null,
    });
  });
});
