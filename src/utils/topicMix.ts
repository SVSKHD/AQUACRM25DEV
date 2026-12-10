// Blog Automation topic mix (backend settings.topicMix,
// AQUAKARTBACKEND src/content/channels/blog/topicMix.js): the share of
// daily blogs per product focus. The slot plan here uses the same rule as
// the server, so the Settings preview matches what will run.

export type TopicMixGroup = {
  id: string;
  label: string;
  weight: number;
  brief: string;
  keywords: string[];
};

export type TopicMixSettings = {
  enabled: boolean;
  groups: TopicMixGroup[];
};

export type BoardTopicMix = {
  groups: { id: string; label: string; weight: number }[];
  plan: { slot: string; focus: string | null }[];
};

// Whole counts per group for n posts (largest remainder).
export const allocate = (weights: number[], n: number) => {
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (!total || n <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (w / total) * n);
  const counts = exact.map(Math.floor);
  let left = n - counts.reduce((sum, c) => sum + c, 0);
  const order = exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    counts[index] += 1;
    left -= 1;
  }
  return counts;
};

// Group index per position, spread evenly: 2:1 → [0, 1, 0].
export const sequence = (counts: number[]) => {
  const total = counts.reduce((sum, c) => sum + c, 0);
  const current = counts.map(() => 0);
  const out: number[] = [];
  for (let step = 0; step < total; step += 1) {
    let best = -1;
    counts.forEach((count, index) => {
      if (!count) return;
      current[index] += count;
      if (best < 0 || current[index] > current[best]) best = index;
    });
    current[best] -= total;
    out.push(best);
  }
  return out;
};

// Which focus each slot gets (null when the mix is off).
export const slotPlan = (
  mix: TopicMixSettings | undefined,
  slots: { name: string }[],
) => {
  const groups = mix?.enabled
    ? mix.groups.filter((g) => Number(g.weight) > 0)
    : [];
  if (!groups.length) return slots.map((s) => ({ slot: s.name, group: null }));
  const order = sequence(
    allocate(
      groups.map((g) => Number(g.weight)),
      slots.length,
    ),
  );
  return slots.map((s, i) => ({ slot: s.name, group: groups[order[i]] }));
};

const ID = /^[a-z][a-z0-9-]{0,39}$/;

// Mirrors the server's schema; keys are the server's field paths.
export const validateTopicMix = (
  mix: TopicMixSettings,
): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (mix.groups.length < 1 || mix.groups.length > 6)
    errors["topicMix.groups"] = "1–6 focus areas";
  const ids = new Set<string>();
  mix.groups.forEach((g, i) => {
    const at = `topicMix.groups.${i}`;
    if (!ID.test(g.id))
      errors[`${at}.id`] = "Lowercase letters, digits, hyphens";
    else if (ids.has(g.id)) errors[`${at}.id`] = "Each focus needs its own id";
    ids.add(g.id);
    if (g.label.trim().length < 2 || g.label.trim().length > 80)
      errors[`${at}.label`] = "2–80 characters";
    if (!Number.isInteger(g.weight) || g.weight < 0 || g.weight > 100)
      errors[`${at}.weight`] = "Whole number, 0–100";
    if (g.brief.trim().length > 300)
      errors[`${at}.brief`] = "At most 300 characters";
    if (g.keywords.length > 30)
      errors[`${at}.keywords`] = "At most 30 keywords";
    else if (
      g.keywords.some((k) => k.trim().length < 2 || k.trim().length > 40)
    )
      errors[`${at}.keywords`] = "Each keyword 2–40 characters";
  });
  if (!mix.groups.some((g) => g.weight > 0))
    errors["topicMix.groups"] = "At least one focus needs a share above 0";
  return errors;
};

// "softener, sand filter" ⇄ ["softener", "sand filter"]
export const keywordsFromText = (text: string) =>
  Array.from(
    new Set(
      text
        .split(",")
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean),
    ),
  );

// A new focus id from its label ("Water heaters" → "water-heaters").
export const idFromLabel = (label: string, taken: string[]) => {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .replace(/^[^a-z]+/, "")
      .slice(0, 34) || "focus";
  let id = base;
  for (let n = 2; taken.includes(id); n += 1) id = `${base}-${n}`;
  return id;
};

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

export const normalizeBoardTopicMix = (raw: unknown): BoardTopicMix | null => {
  if (!isObject(raw) || !Array.isArray(raw.groups)) return null;
  return {
    groups: raw.groups.filter(isObject).map((g) => ({
      id: typeof g.id === "string" ? g.id : "",
      label: typeof g.label === "string" ? g.label : "",
      weight: typeof g.weight === "number" ? g.weight : 0,
    })),
    plan: (Array.isArray(raw.plan) ? raw.plan : [])
      .filter(isObject)
      .map((p) => ({
        slot: typeof p.slot === "string" ? p.slot : "",
        focus: typeof p.focus === "string" ? p.focus : null,
      })),
  };
};

// Focus label for a board job: what its plan used, else the slot's plan.
export const focusLabelFor = (
  mix: BoardTopicMix | null,
  job: { focus: string | null; slot: string | null; kind: string },
) => {
  if (!mix) return null;
  const id =
    job.focus ||
    (job.kind === "slot"
      ? mix.plan.find((p) => p.slot === job.slot)?.focus || null
      : null);
  return id ? mix.groups.find((g) => g.id === id)?.label || id : null;
};
