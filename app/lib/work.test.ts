import { it, expect } from "vitest";
import { parseHoursInput, grid, hours, employeePath, mayUseCompany, taka } from "./work";
it("accepts exact minutes and rejects malformed durations", () => {
  for (const s of ["7.5", "7:30", "7h 30m"]) expect(parseHoursInput(s)).toBe(450);
  for (const s of ["7:75", "-2", "24:01", "1.001", "hello", ""])
    expect(parseHoursInput(s)).toBeNull();
  expect(hours(450)).toBe("7h 30m");
  expect(taka(-1000)).toBe("−৳1,000");
});
it("starts weeks on Saturday", () =>
  expect(grid("2026-12").slice(0, 4)).toEqual(["", "", "", "2026-12-01"]));
it("keeps project and finance routes separate", () => {
  expect(employeePath("/portal/timesheet", false)).toBe(true);
  expect(employeePath("/portal/finance", false)).toBe(false);
  expect(employeePath("/portal/finance/export", true)).toBe(true);
  expect(employeePath("/portal/projects", true)).toBe(false);
  expect(employeePath("/portal/payroll2", true)).toBe(false);
  expect(mayUseCompany({ role: "editor", isPartner: true })).toBe(false);
});
