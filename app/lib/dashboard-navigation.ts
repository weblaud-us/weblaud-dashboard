import {
  LifeBuoy,
  House,
  LayoutDashboard,
  FolderKanban,
  Newspaper,
  Wrench,
  Users,
  Quote,
  HelpCircle,
  Briefcase,
  ClipboardList,
  Info,
  Calculator,
  Phone,
  Inbox,
  Building2,
  Users2,
  LayoutGrid,
  Settings,
  FileSignature,
  Receipt,
  ClipboardCheck,
  Repeat,
  History,
  type LucideIcon,
  Gauge,
  Landmark,
  Clock3,
  Wallet,
  CalendarDays,
  ListChecks,
  CreditCard,
} from "lucide-react";
import type { WorkContext } from "./work";
import { mayUseCompany } from "./work";
import type { PortalUser } from "./types";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  count?: number;
  short?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const BASE_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ to: "/cpadmin", label: "Overview", short: "Home", icon: LayoutDashboard, end: true }],
  },
  {
    label: "Client delivery",
    items: [
      {
        to: "/cpadmin/client-projects",
        label: "Client projects",
        short: "Projects",
        icon: LayoutGrid,
      },
      { to: "/cpadmin/support", label: "Support", icon: LifeBuoy },
      { to: "/cpadmin/organizations", label: "Organizations", icon: Building2 },
      { to: "/cpadmin/people", label: "People", icon: Users2 },
      { to: "/cpadmin/contracts", label: "Documents", icon: FileSignature },
      { to: "/cpadmin/invoices", label: "Invoices", icon: Receipt },
      { to: "/cpadmin/approvals", label: "Approvals", icon: ClipboardCheck },
      { to: "/cpadmin/change-requests", label: "Change requests", icon: Repeat },
      { to: "/cpadmin/audit-log", label: "Audit log", icon: History },
    ],
  },
  {
    label: "Leads",
    items: [
      { to: "/cpadmin/contact-submissions", label: "Submissions", icon: Inbox },
      { to: "/cpadmin/estimate-submissions", label: "Estimates", icon: Calculator },
      { to: "/cpadmin/audit-submissions", label: "Website Audits", icon: Gauge },
      { to: "/cpadmin/applicants", label: "Applicants", icon: ClipboardList },
    ],
  },
  {
    label: "Website content",
    items: [
      { to: "/cpadmin/projects", label: "Portfolio projects", icon: FolderKanban },
      { to: "/cpadmin/client-showcase", label: "Client showcase", icon: Building2 },
      { to: "/cpadmin/insights", label: "Insights", icon: Newspaper },
      { to: "/cpadmin/services", label: "Services", icon: Wrench },
      { to: "/cpadmin/careers", label: "Careers", icon: Briefcase },
      { to: "/cpadmin/team", label: "Team profiles", icon: Users },
      { to: "/cpadmin/testimonials", label: "Testimonials", icon: Quote },
      { to: "/cpadmin/faqs", label: "FAQ", icon: HelpCircle },
    ],
  },
  {
    label: "Site settings",
    items: [
      { to: "/cpadmin/about", label: "About / Stats", icon: Info },
      { to: "/cpadmin/calculator-config", label: "Calculator", icon: Calculator },
      { to: "/cpadmin/contact-info", label: "Contact Info", icon: Phone },
    ],
  },
];

export type Area = "cpadmin" | "portal";
type Identity = Pick<PortalUser, "role" | "orgRole" | "isPartner">;
type Employment = Pick<WorkContext, "employmentType" | "hasEmployment" | "isPartner">;

export function navigation(
  area: Area,
  user: Identity,
  work: Employment | null,
  counts: Record<string, number | undefined> = {},
  newHome = false,
) {
  const base = "/" + area;
  const admin = area === "cpadmin";
  const employee = user.role === "employee";
  const staff = user.role === "manager" || user.role === "admin";
  const partner = admin ? !!work?.isPartner : mayUseCompany(user);
  const groups: NavGroup[] = [];
  const clientHome = !admin && user.role === "user" && newHome;
  const personalHome = !admin && employee && newHome;
  if (admin) groups.push(...BASE_GROUPS.slice(0, 2));
  else if (!employee) {
    const items: NavItem[] = [];
    if (clientHome) items.push({ to: base, label: "Home", icon: House, end: true });
    items.push({
      to: clientHome ? base + "/projects" : base,
      label: "Projects",
      icon: LayoutGrid,
      end: !clientHome,
    });
    if (staff)
      items.push({
        to: base + "/review-queue",
        label: "Review queue",
        short: "Review",
        icon: ClipboardCheck,
      });
    items.push(
      { to: base + "/documents", label: "Documents", icon: FileSignature },
      { to: base + "/billing", label: "Billing", icon: Receipt },
    );
    if (user.role === "user" && user.orgRole === "client_admin")
      items.push({ to: base + "/team", label: "Team", icon: Users });
    groups.push({ label: "Workspace", items });
  }
  if (personalHome || (work && (employee || work.hasEmployment))) {
    const items: NavItem[] = [];
    if (personalHome) items.push({ to: base + "/home", label: "Home", icon: House });
    if (work?.employmentType === "remote")
      items.push({ to: base + "/timesheet", label: "Timesheet", icon: Clock3 });
    items.push({ to: base + "/payslips", label: "My pay", icon: Wallet });
    groups.push({ label: "My work", items });
  }
  if (employee || staff)
    groups.push({
      label: "Staff services",
      items: [
        { to: base + "/calendar", label: "Calendar & news", icon: CalendarDays },
        { to: base + "/leave", label: "Leave", icon: ClipboardCheck },
        { to: base + "/reviews", label: "Private reviews", icon: ListChecks },
        { to: base + "/employment-documents", label: "Employment files", icon: FileSignature },
      ],
    });
  if (partner)
    groups.push({
      label: "Company",
      items: [
        { to: base + "/team-hours", label: "Team hours", icon: CalendarDays },
        { to: base + "/payroll", label: "Payroll", icon: CreditCard },
        { to: base + "/finance", label: "Finance", icon: Landmark },
      ],
    });
  if (admin) groups.push(...BASE_GROUPS.slice(2));
  groups.push({
    label: "Account",
    items: [{ to: base + "/settings", label: "Settings", icon: Settings }],
  });
  const visible = groups.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, count: counts[item.to] })),
  }));
  visible[0].items.splice(clientHome ? 2 : employee && !personalHome ? 0 : 1, 0, {
    to: base + "/today",
    label: "Today",
    icon: ListChecks,
    count: counts[base + "/today"],
  });
  const links = visible.flatMap((g) => g.items);
  const preferred = clientHome
    ? ["", "/projects", "/today", "/billing"]
    : personalHome
      ? ["/home", "/today", "/timesheet", "/payslips"]
      : admin
        ? ["", "/client-projects", "/approvals", "/invoices"]
        : employee
          ? ["/timesheet", "/payslips"]
          : staff
            ? ["", "/review-queue", "/documents"]
            : ["", "/documents", "/billing"];
  const shortcuts = (personalHome ? preferred : [...preferred, "/finance", "/team-hours"])
    .flatMap((path) => links.filter((item) => item.to === base + path))
    .slice(0, 4);
  return { groups: visible, shortcuts, home: shortcuts[0]?.to ?? base, partner };
}

export function isCurrent(item: NavItem, path: string) {
  return (
    path === item.to ||
    (item.to === "/portal" &&
      item.label === "Projects" &&
      (path === "/portal/projects" || path.startsWith("/portal/projects/"))) ||
    (!item.end && path.startsWith(item.to + "/"))
  );
}
