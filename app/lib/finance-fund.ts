import type { Currency, EntryType, Money } from "./finance";

export type FundEntry = {
  _id: string;
  type: EntryType;
  month: string | null;
  date: string | null;
  description: string;
  amount: number;
  currency: Currency;
  person: string | null;
  change: Money;
  balance: Money | null;
};

export const FUND_KINDS = {
  contribution: "Contribution due",
  advance: "Advance to repay",
  note: "Company note",
};

export type FundItem = {
  _id: string;
  kind: keyof typeof FUND_KINDS;
  month: string;
  description: string;
  person: string | null;
  amount: number;
  currency: Currency;
  paid: number;
  remaining: number;
  note: string;
  settled: boolean;
  settledMonth: string | null;
  settlementNote: string;
  payments: string[];
  candidates: string[];
  version: number;
  importSource: string | null;
};

export type CompanyFund = {
  rows: FundEntry[];
  balance: Money;
  cash: Money;
  contributionsDue: Money;
  advancesDue: Money;
  obligations: FundItem[];
};
