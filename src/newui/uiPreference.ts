/*
 * Which UI a signed-in user lands on. The new UI is the default; "Classic UI"
 * in the new profile menu switches to classic and is remembered, and opening
 * /app switches back to the new UI.
 */

export type UiPreference = "classic" | "new";

const KEY = "aquacrm:ui";

export function getUiPreference(): UiPreference {
  try {
    return localStorage.getItem(KEY) === "classic" ? "classic" : "new";
  } catch {
    return "new";
  }
}

export function setUiPreference(value: UiPreference) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* storage refused (private mode): the choice lasts for this page only */
  }
}
