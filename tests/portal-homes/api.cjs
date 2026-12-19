// Loopback fixtures for the built dashboard. No database, mail, or external API calls.
const http = require("node:http");
const finance = require("./finance.cjs");
const id = "a".repeat(24),
  second = "b".repeat(24),
  org = { _id: "c".repeat(24), name: "Northwind Studio" };
const manager = { _id: "m", firstName: "Sara", lastName: "Khan" };
const today = "2026-12-17",
  paidOn = "2026-12-04",
  at = "2026-12-16T10:30:00.000Z";
const project = {
  _id: id,
  status: "active",
  organization: org,
  projectManager: manager,
  team: [manager],
  progress: 68,
  name: "Northwind storefront",
  timeline: {
    milestones: [{ title: "Checkout usability review", dueDate: "2026-12-22", status: "pending" }],
  },
};
const planning = {
  ...project,
  _id: second,
  name: "Brand identity",
  status: "planning",
  progress: 0,
  timeline: { milestones: [] },
};
const invoice = {
  _id: "i1",
  number: "INV-1042",
  project: { _id: id, name: project.name },
  currency: "USD",
  status: "partially_paid",
  total: 4500,
  amountPaid: 1250,
  dueDate: "2026-12-24",
};
const agreement = {
  _id: "d1",
  title: "Storefront design agreement",
  type: "contract",
  project: id,
  status: "accepted",
  createdAt: at,
};
const approval = {
  _id: "a1",
  subjectType: "deliverable",
  status: "pending",
  title: "Review the checkout designs",
  requestedBy: manager,
  createdAt: at,
};
const pay = { month: "2026-11", paidOn };
const salary = { gross: 987654, basic: 850000, houseRent: 110000, otherBenefits: 27654 };
const slip = {
  ...pay,
  userName: "Nora Hasan",
  employmentType: "onsite",
  salary,
  approvedMinutes: null,
  computedAmount: salary.gross,
  adjustment: 0,
  amount: salary.gross,
  eligibility: { eligibleWorkingDays: 20 },
};
const returned = {
  date: "2026-12-15",
  kind: "returned",
  reason: "Please split the client call from the design hours.",
};
const failed = new Set();
let revoked = false;
const approved = new Set();
const corrected = new Set();
const writes = new Map();
const base = "/portal/projects/" + id;
const server = http.createServer(async (req, res) => {
  let body = "";
  for await (const piece of req) body += piece;
  const url = new URL(req.url, "http://localhost");
  const path = url.pathname.replace(/^\/api\/v1/, "");
  const reply = (data, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        data,
        success: status === 200,
        message: status === 200 ? "" : "Fixture unavailable",
      }),
    );
  };
  if (path === "/auth/login") {
    const account = JSON.parse(body).email.split("@")[0];
    failed.delete(account);
    revoked = false;
    approved.delete(account);
    corrected.delete(account);
    writes.set(account, 0);
    return reply({
      accessToken: account,
      refreshToken: "sample-only",
      user: { role: account === "owner" ? "admin" : "employee" },
    });
  }
  const account = req.headers.authorization?.split(" ")[1] || "";
  const sample = account.replace(/^legacy-/, "");
  const role = sample === "owner" ? "admin" : ["client", "viewer", "empty", "failure", "long"].includes(sample)
    ? "user"
    : ["admin", "manager"].includes(sample)
      ? sample
      : "employee";
  const employee = role === "employee",
    partner = ["owner", "partner"].includes(sample) && !revoked,
    remote = !["onsite", "former", "setup"].includes(sample);
  const kind = sample === "setup" ? null : remote ? "remote" : "onsite";
  const roles = {
    _id: account,
    role,
    firstName: sample === "long" ? "AnExtremelyLongNameWithoutSpacesForSmallScreenTesting" : "Nora",
    lastName: "Hasan",
    email: account + "@example.test",
    organization: org,
    isPartner: partner,
    isActive: true,
    orgRole: sample === "viewer" ? "client_viewer" : "client_admin",
  };
  if (path.startsWith("/test/writes/")) return reply(writes.get(path.split("/").at(-1)));
  if (path === "/test/revoke-partner" && req.method === "POST") {
    revoked = true;
    return reply({ ok: true });
  }
  if (path === "/users/me") return reply(roles);
  if (path.startsWith("/finance/"))
    return finance({ path, url, req, res, partner, role, body, reply });
  const admins = [{ id: "d".repeat(24), name: "Sara Khan", role: "admin" }];
  if (path.startsWith("/work/services/")) {
    if (req.method === "POST") return reply({ ok: true });
    if (path.endsWith("/calendar"))
      return reply({
        calendar: {
          today,
          month: "2026-12",
          holidays: [{ date: "2026-12-25", name: "Winter holiday" }],
          working: Array.from(
            { length: 31 },
            (_, i) => "2026-12-" + String(i + 1).padStart(2, "0"),
          ).filter((date) => ![5, 6].includes(new Date(date).getUTCDay())),
        },
        next: "2026-12-20",
        publish: partner,
        notices: [
          {
            _id: "n",
            title: "Studio planning",
            body: "Please share your priorities before the next planning meeting.",
            author: "Sara Khan",
            expires: "2026-12-22",
          },
        ],
        availability: [{ name: "Ari Malik", from: today, through: "2026-12-19" }],
      });
    if (path.endsWith("/leave"))
      return reply({
        today,
        admins,
        review:
          role === "admin"
            ? [
                {
                  id,
                  owner: second,
                  employee: "Ari Malik",
                  from: "2026-12-23",
                  through: "2026-12-24",
                  reviewerName: "Nora Hasan",
                  reason: "Travel",
                  state: "pending",
                },
              ]
            : [],
        mine: [
          {
            id: "l",
            from: "2026-12-21",
            through: "2026-12-22",
            reviewerName: "Sara Khan",
            reason: "Family event",
            state: "approved",
            decision: "Coverage confirmed.",
          },
        ],
      });
    if (path.endsWith("/documents"))
      return reply({
        files: [
          {
            _id: id,
            title: "Employment confirmation",
            owner: account,
            publisher: "admin",
            ownerName: "Nora Hasan",
            version: 2,
            at,
            access: [{ by: "Employee", at }],
          },
        ],
        admin: false,
        people: [],
      });
    if (path.endsWith("/reviews"))
      return reply({
        today,
        admins,
        goals: [
          {
            _id: id,
            owner: role === "admin" ? second : account,
            employee: role === "admin" ? "Ari Malik" : "Nora Hasan",
            reviewerName: role === "admin" ? "Nora Hasan" : "Sara Khan",
            title: "Improve handover quality",
            revision: 1,
            due: "2026-12-28",
            state: role === "admin" ? "submitted" : "active",
            notes: [
              {
                name: role === "admin" ? "Ari Malik" : "Nora Hasan",
                by: role === "admin" ? second : account,
                at,
                state: "active",
                text: "Document the final delivery checklist for every project.",
              },
            ],
          },
        ],
      });
  }
  if (path === base + "/delivery")
    return reply({
      canReport: sample === "client" || role === "admin",
      clientAdmin: sample === "client",
      manage: role === "admin",
      admin: role === "admin",
      approved: [],
      quotes: [],
      pack: {
        files: [{ id, name: "Storefront assets.zip", version: 3 }],
        instructions: "Accept the separate vault invitation.",
        documentation: "See the guide inside the approved package.",
        contact: "Studio support",
        publishedAt: at,
      },
      tickets: [
        {
          _id: id,
          canReply: sample === "client" || role === "admin",
          revision: 0,
          title: "Mobile receipt layout",
          status: "waiting",
          updatedAt: at,
          messages: [
            {
              text: "Can you confirm the device screen size?",
              at,
              name: "Sara Khan",
              client: false,
            },
          ],
        },
      ],
    });
  if (path.startsWith(base + "/delivery/") && req.method === "POST") return reply({ ok: true });
  if (path === base + "/comments")
    return reply([
      { _id: "a", body: "Internal planning", internal: true, createdAt: at },
      { _id: "b", body: "Can you check the font?", mentions: [account], createdAt: at },
    ]);
  if (path === base + "/update-requests")
    return reply([
      { _id: "question", message: "What happens next?", createdAt: at, status: "open" },
    ]);
  if (path === "/portal/invoices/" + id + "/history")
    return reply({
      number: "INV-1042",
      currency: "USD",
      total: 4500,
      remaining: 3250,
      paid: 1250,
      status: "partially_paid",
      payments: [{ _id: id, provider: "manual", createdAt: at, amount: 1250 }],
    });
  if (path === "/work/me")
    return reply({
      today,
      hasEmployment: sample !== "setup",
      employmentType: kind,
      isPartner: partner,
      setupPending: sample === "setup",
      remoteMonths: sample === "former" ? ["2026-11"] : remote ? ["2026-11", "2026-12"] : [],
    });
  if (path === "/portal/notifications/count" || path === "/timesheets/team/pending")
    return reply({ count: 0 });
  if (path === "/portal/dashboard/attention") return reply({ total: 0 });
  if (path === "/portal/projects") return reply(sample === "empty" ? [] : [project, planning]);
  if (path === base || path === "/portal/projects/" + second)
    return reply(path === base ? project : planning);
  if (path.endsWith("/attention")) return reply({ counts: { decisions: 1 } });
  if (path === "/portal/approvals/a1/approve" && req.method === "POST") {
    if (sample !== "client") return reply(null, 403);
    writes.set(account, writes.get(account) + 1);
    await new Promise((resolve) => setTimeout(resolve, 200));
    approved.add(account);
    return reply({ ok: true });
  }
  if (path.endsWith("/approvals"))
    return reply([{ ...approval, status: approved.has(account) ? "approved" : "pending" }]);
  if (path.endsWith("/activity"))
    return reply(
      path.startsWith(base)
        ? [
            {
              _id: "f1",
              type: "file_shared",
              title: "File shared: Checkout screens · v3",
              at,
              link: base + "/files",
            },
            {
              _id: "r1",
              type: "comment_posted",
              title: "New comment",
              excerpt: "The mobile layout is ready for a final review.",
              at,
              link: base + "/discussion",
            },
            {
              _id: "u1",
              type: "update_published",
              title: "Payment flow completed",
              at,
              link: base + "/updates",
            },
          ]
        : [],
    );
  if (path.endsWith("/updates"))
    return reply(
      path.startsWith(base)
        ? [{ _id: "u1", title: "Payment flow completed", status: "published", publishedAt: at }]
        : [],
    );
  if (path === "/onboarding/projects/" + second)
    return reply({
      projectId: second,
      name: planning.name,
      client: true,
      activated: false,
      items: [
        {
          owner: "Client",
          key: "assets",
          title: "Share brand assets and content",
          done: false,
          canEdit: true,
        },
      ],
    });
  if (path === "/portal/invoices") {
    if (sample === "failure" && !failed.has(account)) {
      failed.add(account);
      return reply(null, 503);
    }
    return reply(sample === "empty" ? [] : [invoice]);
  }
  if (path === "/portal/contracts") return reply(sample === "empty" ? [] : [agreement]);
  if (path === "/work/today") {
    if (sample === "offline" && !failed.has(account)) {
      failed.add(account);
      await new Promise((resolve) => setTimeout(resolve, 500));
      return reply(null, 503);
    }
    const filter = url.searchParams.get("project");
    const decision = {
      key: "approval-a1",
      category: "Approvals",
      owner: "Client administrator",
      project: id,
      projectName: project.name,
      when: "upcoming",
      title: approval.title,
      action: "Review",
      href: base + "/decisions/approvals#record-a1",
      due: "2026-12-20",
      days: 1,
    };
    const items =
      role === "user" && !["viewer", "empty"].includes(sample)
        ? filter === second
          ? [
              {
                ...decision,
                key: "onboarding-" + second,
                category: "Onboarding",
                project: second,
                projectName: planning.name,
                title: "Share brand assets and content",
                action: "Open checklist",
                href: "/portal/projects/" + second + "/onboarding",
                due: undefined,
                when: "waiting",
              },
            ]
          : [
              decision,
              {
                ...decision,
                key: "i1",
                category: "Invoices",
                title: "Invoice INV-1042",
                action: "View invoice",
                href: base + "/billing/invoices#record-i1",
                due: invoice.dueDate,
              },
            ]
        : [];
    if (approved.has(account) && items[0]?.key === "approval-a1") items.shift();
    const next =
      !corrected.has(account) && ["remote", "partner"].includes(sample)
        ? returned
        : sample === "draft"
          ? { date: "2026-12-11", kind: "draft" }
          : null;
    const current = remote
      ? {
          todayStatus: next || sample === "holiday" ? null : "submitted",
          workingToday: sample !== "holiday",
          receipt: { date: next ? "2026-12-16" : today, submittedAt: at },
          submittedMinutes: 5130,
          submittedDays: 11,
          workingDays: 23,
          status: "open",
        }
      : null;
    const home = {
      pay: sample === "setup" ? null : pay,
      hours: {
        next,
        remaining: next ? 3 : 0,
        current,
        previous: remote ? { month: "2026-11", status: "paid" } : null,
      },
      company: partner ? { team: 3, payroll: 1, finance: 2 } : undefined,
    };
    if (employee && next)
      items.push({
        key: "time",
        when: "overdue",
        title: "Correct returned hours",
        due: next.date,
        category: "Timesheets",
        owner: "Me",
        action: "Edit day",
        href: "/portal/timesheet?month=2026-12&day=" + next.date + "#day-editor",
      });
    return reply({
      today,
      items,
      setupProjects: [second],
      alerts: items.length ? 1 : 0,
      total: items.length,
      all: items.length,
      page: 1,
      pages: 1,
      unavailable: [],
      counts: { blocked: 0, today: 0, waiting: 0, overdue: 0, upcoming: items.length },
      options: { owners: [], categories: [], projects: [] },
      home: employee && url.searchParams.has("home") ? home : undefined,
    });
  }
  if (path === "/payroll/me")
    return reply({
      employmentType: kind,
      salary,
      current: { month: "2026-12", estimate: null },
      payslips: [slip],
    });
  if (path === "/payroll/me/2026-11") return reply({ payslip: slip });
  if (path === "/timesheets/me/days/2026-12-15" && req.method === "PUT") {
    if (sample !== "remote" || JSON.parse(body).action !== "submit") return reply(null, 403);
    if (!account.startsWith("legacy-") && !failed.has(account)) {
      failed.add(account);
      return reply(null, 503);
    }
    writes.set(account, writes.get(account) + 1);
    await new Promise((resolve) => setTimeout(resolve, 200));
    corrected.add(account);
    return reply({ ok: true });
  }
  if (path === "/timesheets/me")
    return reply({
      calendar: {
        today,
        month: "2026-12",
        dailyMinutes: 480,
        workingDays: 23,
        expectedMinutes: 11040,
        offDays: [5, 6],
        holidays: [],
      },
      eligibility: { from: "2026-12-01", through: "2026-12-31", eligibleWorkingDays: 23 },
      totals: {
        submittedMinutes: 5130,
        submittedWorkingDays: 11,
        missingDays: ["2026-12-14"],
        draftDays: 0,
        returnedDays: 1,
      },
      canEdit: true,
      days: [
        {
          date: returned.date,
          status: corrected.has(account) ? "submitted" : "returned",
          minutes: 450,
          note: "Project delivery",
          returned: corrected.has(account)
            ? null
            : { note: returned.reason, byName: "Sara Khan", at },
          updatedAt: at,
        },
      ],
      state: { revision: 4, events: [], status: "open" },
    });
  return reply([]);
});
server.listen(4326, "127.0.0.1", () => console.log("Portal fixtures ready. PID", process.pid));
