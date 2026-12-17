export type Day = string;
export type Month = string;
export type Kind = "remote" | "onsite";
export type Salary = { basic: number; houseRent: number; otherBenefits: number };
export type Package = Salary & { gross: number };
export type Member = {
  _id: string;
  firstName: string;
  lastName: string;
  avatar?: string;
  title?: string;
  isPartner: boolean;
};
export type Calendar = {
  month: Month;
  today: Day;
  dailyMinutes: number;
  offDays: number[];
  holidays: { date: Day; name: string }[];
  workingDays: number;
  expectedMinutes: number;
  calendarRevision: number;
};
export type Eligibility = {
  from: Day;
  through: Day;
  eligibleWorkingDays: number;
  partial: boolean;
};
export type Returned = { note: string; byName: string; at: string };
export type DayView = {
  date: Day;
  status: "draft" | "submitted" | "returned";
  note: string;
  minutes: number;
  submittedAt: string | null;
  late: boolean;
  returned: Returned | null;
  updatedAt: string;
};
export type ReviewDay =
  | { date: Day; status: "draft" }
  | (Omit<DayView, "status" | "updatedAt"> & { status: "submitted" | "returned" });
export type Exclusion = { date: Day; status: "missing" | "draft" | "returned" };
export type Totals = {
  submittedMinutes: number;
  submittedDays: number;
  submittedWorkingDays: number;
  draftDays: number;
  returnedDays: number;
  missingDays: Day[];
};
export type MonthState = {
  status: "open" | "approved";
  revision: number;
  calculationRevision: string;
  approval: {
    minutes: number;
    days: number;
    expectedMinutes: number;
    byName: string;
    at: string;
    exclusions: Exclusion[];
  } | null;
  payment: { amount: number; paidOn: Day } | null;
  inputsChanged: boolean;
  events: { kind: string; byName: string; at: string; date?: Day; reason?: string }[];
};
export type Estimate = { gross: number; hourlyRate: number | null; amount: number };
export type Rule = {
  effectiveMonth: Month;
  dailyMinutes: number;
  offDays: number[];
  revision: number;
};
export type Settings = {
  rules: Rule[];
  holidays: { date: Day; name: string }[];
  calendarRevision: number;
  updatedAt: string | null;
  updatedByName: string | null;
};
export type Terms = {
  effectiveMonth: Month;
  employmentType: Kind;
  salary: Package | null;
  revision: number;
  setByName: string;
  at: string;
};
export type Profile = {
  startDate: Day;
  endDate: Day | null;
  firstPayrollMonth: Month;
  revision: number;
  terms: Terms[];
};
export type EmploymentWrite = {
  revision: number;
  startDate: Day;
  endDate: Day | null;
  firstPayrollMonth: Month;
  preview?: boolean;
  terms?: { effectiveMonth: Month; employmentType: Kind; salary: Salary | null };
};
export type EmploymentResult = { profile: Profile; affectedMonths: Month[]; lockedMonths: Month[] };
export type WorkContext = {
  today: Day;
  isPartner: boolean;
  employmentType: Kind | null;
  hasEmployment: boolean;
  remoteMonths: Month[];
  setupPending: boolean;
};
export type DayWrite = { revision: number } & (
  { action: "save" | "submit"; note: string; minutes: number } | { action: "withdraw" }
);
export type ApprovalWrite = {
  revision: number;
  calculationRevision: string;
  acknowledgeExclusions?: boolean;
};
export type Payslip = {
  month: Month;
  userName: string;
  employmentType: Kind;
  salary: Package;
  eligibility: Eligibility;
  workingDays: number;
  dailyMinutes: number;
  expectedMinutes: number;
  approvedMinutes: number | null;
  hourlyRate: number | null;
  computedAmount: number;
  adjustment: number;
  adjustmentReason: string | null;
  amount: number;
  currency: "BDT";
  paidOn: Day;
};
export type MyTimesheet = {
  calendar: Calendar;
  eligibility: Eligibility;
  days: DayView[];
  totals: Totals;
  state: MonthState;
  canEdit: boolean;
  lockReason: null | "approved" | "paid";
  estimate: Estimate | null;
};
export type MyPay = {
  employmentType: Kind | null;
  salary: Package | null;
  current: { month: Month; estimate: Estimate | null };
  payslips: Payslip[];
};
export type Recorded = { paymentId: string; entryId: string; status: "paid" | "voided" };
export type Reversal = {
  paymentId: string;
  entryId: string;
  amount: number;
  paidOn: Day;
  voidedAt: string;
  voidedByName: string;
  voidReason: string;
};
export type PayrollRow = {
  user: Member;
  isSelf: boolean;
  employmentType: Kind;
  eligibility: Eligibility;
  salary: Package | null;
  calendar: Calendar;
  revision: number;
  calculationRevision: string;
  submittedMinutes: number | null;
  approvedMinutes: number | null;
  hourlyRate: number | null;
  computedAmount: number | null;
  suggestedPerson: string | null;
  payment: (Recorded & Payslip) | null;
  reversals: Reversal[];
  inputsChanged: boolean;
  blocker:
    | null
    | "no-salary"
    | "not-approved"
    | "not-started"
    | "invalid-calendar"
    | "pending-invite"
    | "before-payroll-start"
    | "self"
    | "paid";
};
export type TeamMember = {
  user: Member;
  isSelf: boolean;
  totals: Totals;
  eligibility: Eligibility;
  expectedMinutes: number;
  state: "open" | "ready" | "approved" | "paid";
};
export type TeamOverview = {
  calendar: Calendar;
  members: TeamMember[];
  daily: { date: Day; submittedMinutes: number; expectedMinutes: number }[];
  counts: { remote: number; ready: number; approved: number; paid: number; returnedDays: number };
};
export type PayrollOverview = {
  posting: boolean;
  month: Month;
  calendar: Calendar;
  financeRate: number | null;
  people: { _id: string; name: string; kind: "worker" | "partner" | "former"; active: boolean }[];
  rows: PayrollRow[];
  totals: {
    due: number;
    paid: number;
    remaining: number;
    people: number;
    paidPeople: number;
    ready: number;
    blocked: number;
  };
};
export type Review = {
  member: Member;
  isSelf: boolean;
  calendar: Calendar;
  eligibility: Eligibility;
  days: ReviewDay[];
  totals: Totals;
  exclusions: Exclusion[];
  state: MonthState;
  computedAmount: number | null;
  canApprove: boolean;
  canReopen: boolean;
  approveBlocked: null | "self" | "month-not-over" | "approved" | "no-salary" | "invalid-calendar";
  reopenBlocked: null | "self" | "paid" | "not-approved";
};

export type RecordPayment = {
  requestId: string; // UUID, retained across retries of this intent
  revision: number;
  calculationRevision: string;
  expectedAmount: number; // reviewed final amount in whole BDT
  paidOn: Day;
  financePerson: string; // confirmed active FinancePerson ID
  expectedRate: number; // rate shown at confirmation
  rate?: number; // explicit override, otherwise use the stored default
  adjustment?: number; // whole BDT, defaults to 0
  adjustmentReason?: string; // 1–300 characters when adjustment is non-zero
  note?: string; // at most 500 characters
};

export function parseHoursInput(value: string) {
  const text = value.trim().toLowerCase();
  const parts = text.match(/^(\d{1,2})(?::|h\s*)(\d{1,2})m?$/);
  const n =
    parts && +parts[2] < 60
      ? +parts[1] * 60 + +parts[2]
      : /^\d+(\.\d+)?$/.test(text)
        ? Number(text) * 60
        : NaN;
  return Number.isFinite(n) && Math.abs(n - Math.round(n)) < 1e-8 && n >= 0 && n <= 1440
    ? Math.round(n)
    : null;
}
export const hours = (n: number) => Math.floor(n / 60) + "h" + (n % 60 ? " " + (n % 60) + "m" : "");
export const taka = (n: number) => (n < 0 ? "−" : "") + "৳" + Math.abs(n).toLocaleString("en-US");
export const monthName = (m: string) =>
  new Date(m + "-01T00:00:00Z").toLocaleString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
export function grid(m: string) {
  const start = new Date(m + "-01T00:00:00Z"),
    offset = (start.getUTCDay() + 1) % 7;
  return Array.from(
    {
      length:
        offset +
        new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate(),
    },
    (_, i) => (i < offset ? "" : m + "-" + String(i - offset + 1).padStart(2, "0")),
  );
}
export function mayUseCompany(user: { isPartner?: boolean; role: string }) {
  return !!user.isPartner && ["admin", "manager", "employee"].includes(user.role);
}
export function employeePath(path: string, company: boolean) {
  return (
    /^\/portal\/(home|today|timesheet|payslips|settings|notifications|push|calendar|leave|reviews|employment-documents)(\/|$)/.test(path) ||
    (company && /^\/portal\/(team-hours|payroll|finance)(\/|$)/.test(path))
  );
}
