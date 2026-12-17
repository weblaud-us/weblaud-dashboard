import { describe, it, expect } from "vitest";
import { homeEnabled, homeBilling, projectFocus } from "./portal-home";
import { navigation, isCurrent } from "./dashboard-navigation";
import { employeePath } from "./work";
import type { ClientProject, Contract, Invoice, Organization } from "./types";

const client = { role: "user", _id: "c1", organization: "north" } as const;
const employee = { role: "employee", _id: "e1", organization: "north" } as const;
const remote = { employmentType: "remote", hasEmployment: true, isPartner: false } as const;
describe("independent home rollout", () => {
  it("opts production in explicitly and ignores unknown values", () => {
    expect(homeEnabled(client, {}, true)).toBe(false);
    expect(homeEnabled(employee, {}, false)).toBe(true);
    expect(homeEnabled(client, { client: "off" }, false)).toBe(false);
    expect(homeEnabled(client, { client: "invalid" }, true)).toBe(false);
    expect(homeEnabled(employee, { client: "on" }, true)).toBe(false);
    expect(homeEnabled(client, { employee: "on" }, true)).toBe(false);
    expect(
      homeEnabled({ ...employee, role: "manager" }, { employee: "on", client: "on" }, false),
    ).toBe(false);
  });
  it("allows explicit accounts and client organizations without admitting staff by organization", () => {
    expect(homeEnabled(client, { client: "c10, c2" }, true)).toBe(false);
    expect(homeEnabled(client, { client: "org:north" }, true)).toBe(true);
    expect(
      homeEnabled(
        { ...client, organization: { _id: "north" } as Organization },
        { client: "org:north" },
        true,
      ),
    ).toBe(true);
    expect(homeEnabled(employee, { employee: "org:north" }, true)).toBe(false);
    expect(homeEnabled(employee, { employee: "e2, e1" }, true)).toBe(true);
  });
  it("keeps client navigation distinct from project details", () => {
    const nav = navigation("portal", client, null, {}, true);
    expect(nav.shortcuts.map((item) => item.label)).toEqual([
      "Home",
      "Projects",
      "Today",
      "Billing",
    ]);
    expect(
      nav.shortcuts
        .filter((item) => isCurrent(item, "/portal/projects/id/files"))
        .map((item) => item.label),
    ).toEqual(["Projects"]);
    expect(nav.groups.flatMap((g) => g.items).some((item) => item.label === "Team")).toBe(false);
  });
  it("keeps company tools separate from personal shortcuts", () => {
    for (const employmentType of ["onsite", "remote"] as const) {
      const nav = navigation(
        "portal",
        { ...employee, isPartner: true },
        { ...remote, employmentType, isPartner: true },
        {},
        true,
      );
      expect(nav.home).toBe("/portal/home");
      expect(nav.shortcuts.map((item) => item.label)).toEqual([
        "Home",
        "Today",
        ...(employmentType === "remote" ? ["Timesheet"] : []),
        "My pay",
      ]);
      expect(employeePath(nav.home, false)).toBe(true);
      expect(employeePath("/portal/projects/id", true)).toBe(false);
    }
  });
});
describe("client home summaries", () => {
  it("selects only a visible project and prioritizes active work", () => {
    const projects = [
      { _id: "p", status: "planning" },
      { _id: "a", status: "active" },
    ] as ClientProject[];
    expect(projectFocus(projects, "")?._id).toBe("a");
    expect(projectFocus(projects, "p")?._id).toBe("p");
    expect(projectFocus(projects, "another-tenant")).toBeUndefined();
    expect(projectFocus([], "")).toBeUndefined();
  });
  it("subtracts partial payments, groups currencies and links to the earliest invoice in scope", () => {
    const invoices = [
      { _id: "1", project: "a", currency: "USD", status: "sent", total: 15, dueDate: "2026-12-19" },
      {
        _id: "2",
        project: { _id: "a" },
        currency: "USD",
        status: "partially_paid",
        amountPaid: 10,
        total: 18,
        dueDate: "2026-12-17",
      },
      {
        _id: "3",
        project: "a",
        currency: "EUR",
        status: "overdue",
        total: 8,
        dueDate: "2026-12-16",
      },
      {
        _id: "4",
        project: "b",
        currency: "EUR",
        status: "sent",
        total: 600,
        dueDate: "2026-12-17",
      },
      {
        _id: "5",
        project: "a",
        currency: "EUR",
        status: "paid",
        total: 800,
        dueDate: "2026-12-15",
      },
    ] as Invoice[];
    const documents = [
      { _id: "d1", type: "contract", project: "b" },
      { _id: "d2", type: "sow", project: { _id: "a" } },
    ] as Contract[];
    expect(homeBilling(invoices, documents, "a")).toMatchObject({
      document: { id: "d2" },
      balances: [
        { currency: "EUR", amount: 8, id: "3" },
        { currency: "USD", amount: 23, id: "2" },
      ],
    });
    expect(homeBilling(null, null, "a").balances).toBeNull();
    expect(homeBilling([], [], "a").balances).toEqual([]);
  });
});
