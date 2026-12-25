import { describe, expect, it } from "vitest";
import { addMonths, monthGrid, parseDateValue, ymd } from "./glassFieldUtils";

describe("glass field helpers", () => {
  it("reads date, date-time and month values", () => {
    expect(ymd(parseDateValue("2026-12-22", "date") as Date)).toBe(
      "2026-12-22",
    );
    expect(
      ymd(parseDateValue("2026-12-22T09:30", "datetime-local") as Date),
    ).toBe("2026-12-22");
    expect(ymd(parseDateValue("2026-02", "month") as Date)).toBe("2026-02-01");
    expect(parseDateValue("", "date")).toBeNull();
    expect(parseDateValue("22/12/2026", "date")).toBeNull();
  });

  it("builds a 6-week grid starting on Sunday", () => {
    const grid = monthGrid(new Date(2026, 11, 1)); // December 2026 starts on a Tuesday
    expect(grid).toHaveLength(42);
    expect(grid[0].getDay()).toBe(0);
    expect(ymd(grid[0])).toBe("2026-11-29");
    expect(ymd(grid[2])).toBe("2026-12-01");
  });

  it("keeps the day within the month when moving months", () => {
    expect(ymd(addMonths(new Date(2026, 0, 31), 1))).toBe("2026-02-28");
    expect(ymd(addMonths(new Date(2026, 2, 31), -1))).toBe("2026-02-28");
  });
});
