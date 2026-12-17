import { describe, expect, it } from "vitest";
import { navigation, isCurrent } from "./dashboard-navigation";
import { parseChoice, resolveTheme, themeBootstrap } from "./dashboard-theme";
import { attentionStatus, matchesSearch } from "./attention";

describe("dashboard appearance", () => {
  it("respects explicit choices, defaults to system and handles corrupt preferences", () => {
    expect(parseChoice("invalid")).toBe("system");
    expect(parseChoice(null)).toBe("system");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("uses the same theme before paint, including when storage is blocked", () => {
    const boot = new Function("document", "matchMedia", "localStorage", themeBootstrap);
    for (const dark of [false, true]) {
      for (const choice of ["light", "system", "dark", "other", null]) {
        const doc = { documentElement: { dataset: { theme: "" } } };
        boot(doc, () => ({ matches: dark }), {
          getItem: () => {
            if (choice === null) throw Error("blocked");
            return choice;
          },
        });
        expect(doc.documentElement.dataset.theme).toBe(resolveTheme(parseChoice(choice), dark));
      }
    }
  });
});

const remote = { hasEmployment: true, employmentType: "remote", isPartner: false } as const;
const paths = (nav: ReturnType<typeof navigation>) =>
  nav.groups.flatMap((g) => g.items.map((item) => item.to));

describe("dashboard destinations", () => {
  it("puts delivery in the admin shortcuts and keeps the two project lists distinct", () => {
    const nav = navigation("cpadmin", { role: "admin" }, null);
    expect(nav.shortcuts.map((i) => i.to)).toEqual([
      "/cpadmin",
      "/cpadmin/client-projects",
      "/cpadmin/approvals",
      "/cpadmin/invoices",
    ]);
    expect(paths(nav)).toContain("/cpadmin/projects");
    expect(paths(nav)).not.toContain("/cpadmin/finance");
    expect(isCurrent(nav.shortcuts[0], "/cpadmin/people")).toBe(false);
    expect(isCurrent(nav.shortcuts[1], "/cpadmin/client-projects/new")).toBe(true);
    expect(isCurrent(nav.shortcuts[1], "/cpadmin/client-projects-extra")).toBe(false);
  });
  it("keeps client and staff navigation separate even when project badges update", () => {
    const client = navigation("portal", { role: "user" }, null, { "/portal": 5 });
    const manager = navigation("portal", { role: "manager" }, remote);
    expect(client.shortcuts[0].count).toBe(5);
    expect(isCurrent(client.shortcuts[0], "/portal/projects/123/work")).toBe(true);
    expect(paths(client)).not.toContain("/portal/review-queue");
    expect(paths(client)).not.toContain("/portal/team");
    expect(paths(navigation("portal", { role: "user", orgRole: "client_admin" }, null))).toContain(
      "/portal/team",
    );
    expect(paths(manager)).toContain("/portal/review-queue");
    expect(paths(manager)).toContain("/portal/timesheet");
    expect(paths(manager)).not.toContain("/portal/team-hours");
  });
  it("only exposes work links for employees, including the right home by employment type", () => {
    const nav = navigation("portal", { role: "employee" }, remote);
    expect(nav.home).toBe("/portal/timesheet");
    expect(paths(nav)).toEqual([
      "/portal/today",
      "/portal/timesheet",
      "/portal/payslips",
      "/portal/calendar",
      "/portal/leave",
      "/portal/reviews",
      "/portal/employment-documents",
      "/portal/settings",
    ]);
    const onsite = navigation(
      "portal",
      { role: "employee" },
      { ...remote, employmentType: "onsite" },
    );
    expect(onsite.home).toBe("/portal/payslips");
    expect(paths(onsite)).not.toContain("/portal/timesheet");
  });
  it("adds company work only to partners, under the correct area", () => {
    for (const area of ["cpadmin", "portal"] as const) {
      const nav = navigation(
        area,
        { role: area === "cpadmin" ? "admin" : "employee", isPartner: true },
        { ...remote, isPartner: true },
      );
      for (const target of ["team-hours", "payroll", "finance"])
        expect(paths(nav)).toContain(`/${area}/${target}`);
      expect(nav.shortcuts.length).toBeLessThanOrEqual(4);
      for (const item of nav.shortcuts) expect(paths(nav)).toContain(item.to);
    }
  });
});

it("limits attention filters to statuses supported by each destination", () => {
  expect(attentionStatus("projects", "on_hold")).toBe("on_hold");
  expect(attentionStatus("projects", "overdue")).toBe("");
  expect(attentionStatus("contracts", "client_signed")).toBe("client_signed");
  expect(attentionStatus("documents", "accepted")).toBe("accepted");
  expect(attentionStatus("approvals", "rejected")).toBe("rejected");
  expect(attentionStatus("invoices", "partially_paid")).toBe("partially_paid");
  expect(attentionStatus("invoices", "overdue")).toBe("overdue");
  expect(attentionStatus("approvals", "pending")).toBe("pending");
  expect(attentionStatus("contracts", "sent")).toBe("sent");
  expect(attentionStatus("change-requests", "quoted")).toBe("quoted");
  expect(attentionStatus("change-requests", "requested")).toBe("requested");
  expect(attentionStatus("invoices", "pending")).toBe("");
  expect(attentionStatus("approvals", null)).toBe("");
  expect(attentionStatus("approvals", "toString")).toBe("");
});

describe("dashboard search", () => {
  it("matches a single populated field, ignoring case and outer whitespace", () => {
    expect(matchesSearch("  north ", "INV-001", undefined, "Northwind")).toBe(true);
    expect(matchesSearch("khan", "Portal refresh", "Sara Khan")).toBe(true);
    expect(matchesSearch("north", "INV-001", null, "South")).toBe(false);
  });

  it("treats punctuation literally and an empty search as no filter", () => {
    expect(matchesSearch("[3]", "Invoice [3]")).toBe(true);
    expect(matchesSearch(".*", "ABC")).toBe(false);
    expect(matchesSearch("  ", null, undefined)).toBe(true);
  });
});
