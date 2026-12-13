import { describe, expect, it } from "vitest";
import {
  convert,
  describeChanges,
  entryQuery,
  financeBase,
  formatAmount,
  formatBdt,
  formatMonth,
  formatUsd,
  formatWhen,
  readEntryForm,
  readNumber,
  validationMessages,
} from "./finance";

function form(entries: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(entries)) data.append(name, value);
  return data;
}

const expense = {
  type: "expense",
  amount: "1,250.505",
  currency: "BDT",
  rate: "123",
  date: "2026-05-14",
  description: "  Hosting  ",
  category: "Domain & Hosting",
  person: "64b7f0c2a1b2c3d4e5f60718",
  note: " renewal ",
};

describe("money", () => {
  it("writes BDT whole and USD in cents, as the sheet did", () => {
    expect(formatBdt(12345.4)).toBe("12,345 BDT");
    expect(formatBdt(64033.25, { exact: true })).toBe("64,033.25 BDT");
    expect(formatUsd(100.371)).toBe("$100.37");
    expect(formatUsd(-12.5)).toBe("−$12.50");
    expect(formatBdt(-1500)).toBe("−1,500 BDT");
  });

  it("never shows minus zero", () => {
    expect(formatBdt(-0.2)).toBe("0 BDT");
    expect(formatUsd(-0.001)).toBe("$0.00");
  });

  it("shows an amount in the currency it was entered in", () => {
    expect(formatAmount(5.75, "USD")).toBe("$5.75");
    expect(formatAmount(700, "BDT")).toBe("700 BDT");
  });

  it("converts for the preview, both ways", () => {
    expect(convert(10, "USD", 123)).toEqual({ usd: 10, bdt: 1230 });
    expect(convert(2460, "BDT", 123)).toEqual({ bdt: 2460, usd: 20 });
    expect(convert(0, "BDT", 123)).toBeNull();
    expect(convert(10, "USD", NaN)).toBeNull();
  });

  it("reads numbers typed with thousands separators", () => {
    expect(readNumber("1,250.50")).toBe(1250.5);
    expect(readNumber(" 99 ")).toBe(99);
    expect(readNumber("")).toBeNaN();
    expect(readNumber("12abc")).toBeNaN();
    expect(readNumber(null)).toBeNaN();
  });
});

describe("dates", () => {
  it("names months and days in UTC, so the server and browser agree", () => {
    expect(formatMonth("2026-05")).toBe("May 2026");
    expect(formatMonth("2026-05", { short: true })).toBe("May 2026");
    expect(formatWhen({ date: "2026-05-01T00:00:00.000Z", month: "2026-05" })).toBe("May 1, 2026");
    expect(formatWhen({ date: null, month: "2025-10" })).toBe("October 2025");
    expect(formatWhen({ date: null, month: null })).toBe("No date");
  });
});

describe("readEntryForm", () => {
  it("trims text, rounds to cents and keeps what an expense needs", () => {
    expect(readEntryForm(form(expense))).toEqual({
      body: {
        type: "expense",
        amount: 1250.51,
        currency: "BDT",
        rate: 123,
        date: "2026-05-14",
        monthOnly: false,
        description: "Hosting",
        category: "Domain & Hosting",
        person: "64b7f0c2a1b2c3d4e5f60718",
        note: "renewal",
      },
    });
  });

  it("drops the person and category a client payment has no use for", () => {
    const result = readEntryForm(form({ ...expense, type: "income", currency: "USD" }));
    expect(result).toMatchObject({ body: { type: "income", currency: "USD" } });
    expect("body" in result && result.body).not.toHaveProperty("person");
    expect("body" in result && result.body).not.toHaveProperty("category");
  });

  it("treats 'paid by the company' as no person", () => {
    const result = readEntryForm(form({ ...expense, person: "company" }));
    expect("body" in result && result.body).not.toHaveProperty("person");
  });

  it("sends the first of the month when only the month is known", () => {
    const result = readEntryForm(
      form({ ...expense, date: "2026-05-14", monthOnly: "on", month: "2025-10" }),
    );
    expect(result).toMatchObject({ body: { date: "2025-10-01", monthOnly: true } });
  });

  it("sends no date at all when none is given", () => {
    const result = readEntryForm(form({ ...expense, date: "" }));
    expect("body" in result && result.body).not.toHaveProperty("date");
    expect("body" in result && result.body).not.toHaveProperty("monthOnly");
  });

  it("explains what is wrong before calling the API", () => {
    expect(readEntryForm(form({ ...expense, type: "gift" }))).toEqual({
      error: "Choose what kind of entry this is.",
    });
    expect(readEntryForm(form({ ...expense, amount: "0" }))).toEqual({
      error: "Enter an amount above 0.",
    });
    expect(readEntryForm(form({ ...expense, amount: "lots" }))).toEqual({
      error: "Enter an amount above 0.",
    });
    expect(readEntryForm(form({ ...expense, rate: "" }))).toHaveProperty("error");
  });
});

describe("validationMessages", () => {
  it("lists the API's sentences and ignores anything else", () => {
    expect(
      validationMessages([
        { field: "amount", errors: ["The amount must be above 0."] },
        { field: "date", errors: ["Choose a date.", 3] },
        "noise",
      ]),
    ).toEqual(["The amount must be above 0.", "Choose a date."]);
    expect(validationMessages(undefined)).toEqual([]);
  });
});

describe("entryQuery", () => {
  it("passes only known, filled-in filters to the API", () => {
    const params = new URLSearchParams("q=+hosting+&type=&category=Other&evil=1&period=2026");
    expect(entryQuery(params, { page: 2, limit: 20 })).toBe(
      "q=hosting&category=Other&period=2026&page=2&limit=20",
    );
  });
});

describe("describeChanges", () => {
  const before = {
    type: "expense",
    description: "Hosting",
    amount: 1000,
    currency: "BDT",
    rate: 123,
    month: "2026-05",
    date: "2026-05-14",
    category: "Domain & Hosting",
    person: "Arif",
    note: "",
  };

  it("lists only the fields that changed, with readable values", () => {
    const after = { ...before, amount: 1200, person: null, note: "renewal" };
    expect(describeChanges({ before, after })).toEqual([
      { field: "amount", label: "Amount", from: "1,000", to: "1,200" },
      { field: "person", label: "Person", from: "Arif", to: "—" },
      { field: "note", label: "Note", from: "—", to: "renewal" },
    ]);
  });

  it("shows a moved date once, not again as its month", () => {
    const after = { ...before, month: "2026-06", date: "2026-06-02" };
    expect(describeChanges({ before, after })).toEqual([
      { field: "date", label: "Date", from: "May 14, 2026", to: "Jun 2, 2026" },
    ]);
  });

  it("shows the month when only the month is known", () => {
    const after = { ...before, month: "2026-06", date: null };
    expect(describeChanges({ before, after }).map((c) => [c.label, c.to])).toEqual([
      ["Date", "—"],
      ["Month", "June 2026"],
    ]);
  });

  it("lists every value of an entry that was added or deleted", () => {
    const added = describeChanges({ before: null, after: before });
    expect(added[0]).toEqual({ field: "type", label: "Type", from: "", to: "Expense" });
    expect(added).toHaveLength(10);
    const deleted = describeChanges({ before, after: null });
    expect(deleted.find((c) => c.field === "currency")).toEqual({
      field: "currency",
      label: "Currency",
      from: "BDT",
      to: "",
    });
  });

  it("names access levels and person kinds", () => {
    expect(describeChanges({ before: { access: "none" }, after: { access: "edit" } })).toEqual([
      { field: "access", label: "Finance access", from: "No access", to: "Can edit" },
    ]);
    expect(
      describeChanges({ before: { kind: "partner" }, after: { kind: "former" } })[0].to,
    ).toBe("Former partner");
  });
});

describe("financeBase", () => {
  it("keeps the reader in the area they came from", () => {
    expect(financeBase("/cpadmin/finance/transactions")).toBe("/cpadmin/finance");
    expect(financeBase("/portal/finance")).toBe("/portal/finance");
  });
});
