/*
 * Which UI a signed-in user lands on. The classic UI stays the default while
 * screens move to the new UI; opening /app switches the preference to "new",
 * "Classic UI" in the new profile menu switches it back.
 */

export type UiPreference = "classic" | "new";

const KEY = "aquacrm:ui";

export function getUiPreference(): UiPreference {
  try {
    return localStorage.getItem(KEY) === "new" ? "new" : "classic";
  } catch {
    return "classic";
  }
}

export function setUiPreference(value: UiPreference) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* storage refused (private mode): the choice lasts for this page only */
  }
}
