export type TrackColor = "cobalt" | "coral" | "yellow" | "ink" | "teal";

export type TaskStatus = "planned" | "in-progress" | "in-review" | "at-risk" | "done";

export type TaskKind = "task" | "milestone";

export type TaskIconType = "spec" | "code" | "design" | "flag" | "qa" | "launch";

export interface TeamMember {
  id: string;
  name: string;
  initials: string;
  role: string;
  accent: TrackColor;
  weeklyCapacity: number; // hours per week
}

export interface TimelineTask {
  id: string;
  phase: string;
  title: string;
  ownerId: string;
  startDay: number; // 0-indexed from May 4 (total 42 days = 6 weeks)
  duration: number; // in days (1 for milestone)
  progress: number; // 0 to 100
  color: TrackColor;
  status: TaskStatus;
  kind: TaskKind;
  icon: TaskIconType;
  dependsOn?: string;
  weeklyHours: number;
  note: string;
}

export interface RelayProject {
  id: string;
  name: string;
  code: string;
  summary: string;
  accent: TrackColor;
  targetRelease: string;
  tasks: TimelineTask[];
}

export interface WorkflowScenario {
  id: string;
  label: string;
  projectId: string;
  headline: string;
  summary: string;
  cadence: string;
  steps: {
    index: string;
    title: string;
    detail: string;
    span: string;
    color: TrackColor;
  }[];
  bars: {
    label: string;
    startPct: number;
    widthPct: number;
    color: TrackColor;
  }[];
}

export interface PricingPlan {
  id: "starter" | "team" | "studio";
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  badge?: string;
  highlight?: boolean;
  ctaLabel: string;
  features: string[];
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const TOTAL_TIMELINE_DAYS = 42; // 6 weeks: May 4 – Jun 14, 2026
export const TODAY_DAY_INDEX = 17; // Thu, May 21

export interface WeekColumn {
  label: string;
  shortLabel: string;
  month: string;
  startDay: number;
  days: number;
}

export const MONTH_WEEKS: WeekColumn[] = [
  { label: "May 4", shortLabel: "W19", month: "May 2026", startDay: 0, days: 7 },
  { label: "May 11", shortLabel: "W20", month: "May 2026", startDay: 7, days: 7 },
  { label: "May 18", shortLabel: "W21", month: "May 2026", startDay: 14, days: 7 },
  { label: "May 25", shortLabel: "W22", month: "May 2026", startDay: 21, days: 7 },
  { label: "Jun 1", shortLabel: "W23", month: "June 2026", startDay: 28, days: 7 },
  { label: "Jun 8", shortLabel: "W24", month: "June 2026", startDay: 35, days: 7 },
];

export const TWO_DAY_TICKS: { label: string; day: number; isWeekend?: boolean }[] = [
  { label: "May 4", day: 0 },
  { label: "6", day: 2 },
  { label: "8", day: 4 },
  { label: "11", day: 7 },
  { label: "13", day: 9 },
  { label: "15", day: 11 },
  { label: "May 18", day: 14 },
  { label: "20", day: 16 },
  { label: "22", day: 18 },
  { label: "May 25", day: 21 },
  { label: "27", day: 23 },
  { label: "29", day: 25 },
  { label: "Jun 1", day: 28 },
  { label: "3", day: 30 },
  { label: "5", day: 32 },
  { label: "Jun 8", day: 35 },
  { label: "10", day: 37 },
  { label: "12", day: 39 },
];

const BASE_MONTH_DAYS = [
  "May 4", "May 5", "May 6", "May 7", "May 8", "May 9", "May 10",
  "May 11", "May 12", "May 13", "May 14", "May 15", "May 16", "May 17",
  "May 18", "May 19", "May 20", "May 21", "May 22", "May 23", "May 24",
  "May 25", "May 26", "May 27", "May 28", "May 29", "May 30", "May 31",
  "Jun 1", "Jun 2", "Jun 3", "Jun 4", "Jun 5", "Jun 6", "Jun 7",
  "Jun 8", "Jun 9", "Jun 10", "Jun 11", "Jun 12", "Jun 13", "Jun 14",
];

export function formatDayLabel(dayIndex: number): string {
  const clamped = Math.max(0, Math.min(BASE_MONTH_DAYS.length - 1, Math.round(dayIndex)));
  return BASE_MONTH_DAYS[clamped];
}

export function formatRangeLabel(startDay: number, duration: number, kind: TaskKind): string {
  if (kind === "milestone" || duration <= 1) {
    return formatDayLabel(startDay);
  }
  return `${formatDayLabel(startDay)} – ${formatDayLabel(startDay + duration - 1)}`;
}

export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: "ak",
    name: "Anna Keller",
    initials: "AK",
    role: "Design Lead",
    accent: "cobalt",
    weeklyCapacity: 36,
  },
  {
    id: "mr",
    name: "Mateo Ruiz",
    initials: "MR",
    role: "Staff Engineer",
    accent: "ink",
    weeklyCapacity: 40,
  },
  {
    id: "sl",
    name: "Sora Lin",
    initials: "SL",
    role: "Product Manager",
    accent: "coral",
    weeklyCapacity: 32,
  },
  {
    id: "do",
    name: "David Okafor",
    initials: "DO",
    role: "Frontend Eng",
    accent: "yellow",
    weeklyCapacity: 40,
  },
  {
    id: "ht",
    name: "Hannah Tadesse",
    initials: "HT",
    role: "QA & Release",
    accent: "teal",
    weeklyCapacity: 36,
  },
];

export const INITIAL_PROJECTS: RelayProject[] = [
  {
    id: "checkout-q2",
    name: "Q2 Mobile Checkout",
    code: "CHK-26",
    summary: "Single-sheet checkout flow for iOS and mobile web.",
    accent: "cobalt",
    targetRelease: "Jun 11",
    tasks: [
      {
        id: "chk-1",
        phase: "Research & Specs",
        title: "Payment sheet wireframes",
        ownerId: "ak",
        startDay: 1,
        duration: 8,
        progress: 100,
        color: "yellow",
        status: "done",
        kind: "task",
        icon: "design",
        weeklyHours: 14,
        note: "Signed off across iOS and responsive mobile breakpoints.",
      },
      {
        id: "chk-2",
        phase: "Research & Specs",
        title: "Tax & currency edge cases",
        ownerId: "sl",
        startDay: 5,
        duration: 7,
        progress: 100,
        color: "ink",
        status: "done",
        kind: "task",
        icon: "spec",
        dependsOn: "chk-1",
        weeklyHours: 12,
        note: "VAT rounding and multi-currency fallback rules locked.",
      },
      {
        id: "chk-3",
        phase: "Research & Specs",
        title: "Architecture sign-off",
        ownerId: "mr",
        startDay: 12,
        duration: 1,
        progress: 100,
        color: "coral",
        status: "done",
        kind: "milestone",
        icon: "flag",
        dependsOn: "chk-2",
        weeklyHours: 4,
        note: "Milestone cleared ahead of core engineering sprint.",
      },
      {
        id: "chk-4",
        phase: "Core Build",
        title: "Tokenized card vault API",
        ownerId: "mr",
        startDay: 12,
        duration: 12,
        progress: 75,
        color: "cobalt",
        status: "in-progress",
        kind: "task",
        icon: "code",
        dependsOn: "chk-3",
        weeklyHours: 24,
        note: "Idempotent retries complete; webhook replay testing active.",
      },
      {
        id: "chk-5",
        phase: "Core Build",
        title: "Express wallet UI states",
        ownerId: "do",
        startDay: 15,
        duration: 11,
        progress: 60,
        color: "cobalt",
        status: "in-progress",
        kind: "task",
        icon: "code",
        dependsOn: "chk-1",
        weeklyHours: 22,
        note: "Keyboard navigation and error recovery flows in progress.",
      },
      {
        id: "chk-6",
        phase: "Core Build",
        title: "3DS fallback verification",
        ownerId: "mr",
        startDay: 22,
        duration: 8,
        progress: 30,
        color: "coral",
        status: "at-risk",
        kind: "task",
        icon: "code",
        dependsOn: "chk-4",
        weeklyHours: 18,
        note: "Waiting on sandbox issuer credentials from EU gateway.",
      },
      {
        id: "chk-7",
        phase: "Release & QA",
        title: "Device matrix & latency QA",
        ownerId: "ht",
        startDay: 27,
        duration: 9,
        progress: 20,
        color: "teal",
        status: "in-review",
        kind: "task",
        icon: "qa",
        dependsOn: "chk-5",
        weeklyHours: 20,
        note: "Automated checkout smoke suite across 14 handheld profiles.",
      },
      {
        id: "chk-8",
        phase: "Release & QA",
        title: "Merchant rollout checklist",
        ownerId: "sl",
        startDay: 31,
        duration: 7,
        progress: 15,
        color: "yellow",
        status: "planned",
        kind: "task",
        icon: "spec",
        dependsOn: "chk-6",
        weeklyHours: 14,
        note: "Phased 10% -> 50% -> 100% feature flag schedule.",
      },
      {
        id: "chk-9",
        phase: "Release & QA",
        title: "Public checkout launch",
        ownerId: "sl",
        startDay: 38,
        duration: 1,
        progress: 0,
        color: "coral",
        status: "planned",
        kind: "milestone",
        icon: "launch",
        dependsOn: "chk-7",
        weeklyHours: 4,
        note: "Go-live gate pending 3DS fallback sign-off.",
      },
    ],
  },
  {
    id: "design-system-3",
    name: "Design System 3.0",
    code: "DS-30",
    summary: "Unified Swiss typography tokens and accessible primitives.",
    accent: "yellow",
    targetRelease: "Jun 9",
    tasks: [
      {
        id: "ds-1",
        phase: "Token Audit",
        title: "Color contrast & type scale",
        ownerId: "ak",
        startDay: 0,
        duration: 9,
        progress: 100,
        color: "yellow",
        status: "done",
        kind: "task",
        icon: "design",
        weeklyHours: 18,
        note: "All neutral and accent tokens verified at WCAG AA.",
      },
      {
        id: "ds-2",
        phase: "Token Audit",
        title: "CSS variable bridge spec",
        ownerId: "do",
        startDay: 7,
        duration: 8,
        progress: 90,
        color: "ink",
        status: "in-review",
        kind: "task",
        icon: "code",
        dependsOn: "ds-1",
        weeklyHours: 16,
        note: "Zero-runtime custom property output validated.",
      },
      {
        id: "ds-3",
        phase: "Component Kit",
        title: "Form & combobox primitives",
        ownerId: "do",
        startDay: 14,
        duration: 12,
        progress: 65,
        color: "cobalt",
        status: "in-progress",
        kind: "task",
        icon: "code",
        dependsOn: "ds-2",
        weeklyHours: 24,
        note: "Roving tabindex and screen-reader announcements active.",
      },
      {
        id: "ds-4",
        phase: "Component Kit",
        title: "Data table & timeline kit",
        ownerId: "ak",
        startDay: 16,
        duration: 11,
        progress: 50,
        color: "yellow",
        status: "in-progress",
        kind: "task",
        icon: "design",
        dependsOn: "ds-1",
        weeklyHours: 18,
        note: "Sticky header and keyboard grid focus specs.",
      },
      {
        id: "ds-5",
        phase: "Component Kit",
        title: "Beta package freeze",
        ownerId: "ak",
        startDay: 27,
        duration: 1,
        progress: 0,
        color: "coral",
        status: "planned",
        kind: "milestone",
        icon: "flag",
        dependsOn: "ds-3",
        weeklyHours: 4,
        note: "Internal release candidate published for team adoption.",
      },
      {
        id: "ds-6",
        phase: "Migration",
        title: "Visual regression snapshots",
        ownerId: "ht",
        startDay: 27,
        duration: 8,
        progress: 10,
        color: "teal",
        status: "planned",
        kind: "task",
        icon: "qa",
        dependsOn: "ds-5",
        weeklyHours: 18,
        note: "42 component matrices audited at 360px and 1440px.",
      },
      {
        id: "ds-7",
        phase: "Migration",
        title: "App shell migration guide",
        ownerId: "sl",
        startDay: 29,
        duration: 8,
        progress: 25,
        color: "ink",
        status: "in-progress",
        kind: "task",
        icon: "spec",
        dependsOn: "ds-4",
        weeklyHours: 12,
        note: "Codemod notes and deprecation timeline for feature squads.",
      },
      {
        id: "ds-8",
        phase: "Migration",
        title: "v3.0 stable publish",
        ownerId: "do",
        startDay: 36,
        duration: 1,
        progress: 0,
        color: "coral",
        status: "planned",
        kind: "milestone",
        icon: "launch",
        dependsOn: "ds-6",
        weeklyHours: 4,
        note: "Final package cut and documentation release.",
      },
    ],
  },
  {
    id: "eu-billing",
    name: "EU Billing Rollout",
    code: "EUB-14",
    summary: "SEPA debit, localized invoicing, and VAT compliance.",
    accent: "coral",
    targetRelease: "Jun 12",
    tasks: [
      {
        id: "eu-1",
        phase: "Compliance",
        title: "SEPA mandate legal copy",
        ownerId: "sl",
        startDay: 2,
        duration: 9,
        progress: 100,
        color: "ink",
        status: "done",
        kind: "task",
        icon: "spec",
        weeklyHours: 14,
        note: "Reviewed for DE, FR, NL, and CH billing entities.",
      },
      {
        id: "eu-2",
        phase: "Compliance",
        title: "Invoice PDF layout grid",
        ownerId: "ak",
        startDay: 8,
        duration: 8,
        progress: 85,
        color: "yellow",
        status: "in-review",
        kind: "task",
        icon: "design",
        dependsOn: "eu-1",
        weeklyHours: 14,
        note: "A4 Swiss ledger layout with itemized VAT summary.",
      },
      {
        id: "eu-3",
        phase: "Ledger API",
        title: "Multi-entity tax engine",
        ownerId: "mr",
        startDay: 11,
        duration: 13,
        progress: 65,
        color: "cobalt",
        status: "in-progress",
        kind: "task",
        icon: "code",
        dependsOn: "eu-1",
        weeklyHours: 26,
        note: "Reverse-charge validation wired to VIES cache.",
      },
      {
        id: "eu-4",
        phase: "Ledger API",
        title: "SEPA settlement retries",
        ownerId: "mr",
        startDay: 20,
        duration: 9,
        progress: 25,
        color: "coral",
        status: "at-risk",
        kind: "task",
        icon: "code",
        dependsOn: "eu-3",
        weeklyHours: 18,
        note: "Bank holiday calendar sync needs final sign-off.",
      },
      {
        id: "eu-5",
        phase: "Ledger API",
        title: "Billing portal localization",
        ownerId: "do",
        startDay: 18,
        duration: 11,
        progress: 55,
        color: "cobalt",
        status: "in-progress",
        kind: "task",
        icon: "code",
        dependsOn: "eu-2",
        weeklyHours: 20,
        note: "Localized number formatting and IBAN validation live.",
      },
      {
        id: "eu-6",
        phase: "Partner Launch",
        title: "Pilot ledger reconciliation",
        ownerId: "ht",
        startDay: 28,
        duration: 9,
        progress: 10,
        color: "teal",
        status: "planned",
        kind: "task",
        icon: "qa",
        dependsOn: "eu-4",
        weeklyHours: 22,
        note: "Parallel shadow ledger checks across 50 test accounts.",
      },
      {
        id: "eu-7",
        phase: "Partner Launch",
        title: "EU billing GA release",
        ownerId: "sl",
        startDay: 39,
        duration: 1,
        progress: 0,
        color: "coral",
        status: "planned",
        kind: "milestone",
        icon: "launch",
        dependsOn: "eu-6",
        weeklyHours: 4,
        note: "General availability for European self-serve plans.",
      },
    ],
  },
];

export const WORKFLOW_SCENARIOS: WorkflowScenario[] = [
  {
    id: "launches",
    label: "Product launches",
    projectId: "checkout-q2",
    headline: "Keep design, API, and QA locked to one release date.",
    summary:
      "When a gateway review slips by three days, Relay surfaces the exact downstream QA and rollout tasks affected before standup.",
    cadence: "6-week release window · 3 handoff phases",
    steps: [
      {
        index: "01",
        title: "Map specs to build tracks",
        detail: "Link design wireframes directly to frontend and vault API tasks.",
        span: "May 4 – May 15",
        color: "yellow",
      },
      {
        index: "02",
        title: "Flag critical-path drift early",
        detail: "Coral risk markers highlight blockers sitting behind the today line.",
        span: "May 18 – Jun 2",
        color: "coral",
      },
      {
        index: "03",
        title: "Lock launch readiness",
        detail: "Switch to Milestones view to review every go-live gate in one list.",
        span: "Jun 3 – Jun 11",
        color: "cobalt",
      },
    ],
    bars: [
      { label: "Specs & Wireframes", startPct: 2, widthPct: 24, color: "yellow" },
      { label: "Vault API & Wallet UI", startPct: 26, widthPct: 38, color: "cobalt" },
      { label: "3DS Fallback Risk", startPct: 50, widthPct: 22, color: "coral" },
      { label: "QA & Public Rollout", startPct: 68, widthPct: 28, color: "teal" },
    ],
  },
  {
    id: "design-systems",
    label: "Design systems",
    projectId: "design-system-3",
    headline: "Coordinate token freezes and multi-team migrations.",
    summary:
      "Give component engineers and product designers one shared timeline so visual regression gates never collide with feature freezes.",
    cadence: "5-week system rollout · 2 milestones",
    steps: [
      {
        index: "01",
        title: "Freeze foundation tokens",
        detail: "Audit contrast ratios and export CSS variables before component work.",
        span: "May 4 – May 18",
        color: "yellow",
      },
      {
        index: "02",
        title: "Ship accessible primitives",
        detail: "Track keyboard interaction specs alongside engineering build bars.",
        span: "May 18 – May 31",
        color: "cobalt",
      },
      {
        index: "03",
        title: "Verify snapshots & publish",
        detail: "Run responsive visual diff suites prior to the v3.0 tag.",
        span: "Jun 1 – Jun 9",
        color: "teal",
      },
    ],
    bars: [
      { label: "Contrast & Tokens", startPct: 0, widthPct: 28, color: "yellow" },
      { label: "Primitives & Table Kit", startPct: 28, widthPct: 36, color: "cobalt" },
      { label: "Beta Freeze", startPct: 62, widthPct: 8, color: "coral" },
      { label: "Visual QA & v3.0", startPct: 68, widthPct: 26, color: "teal" },
    ],
  },
  {
    id: "compliance",
    label: "Platform rollouts",
    projectId: "eu-billing",
    headline: "Run legal, ledger, and partner pilots in parallel.",
    summary:
      "Balance backend engineering load across compliance deadlines and watch every regional dependency resolve on one date grid.",
    cadence: "6-week rollout · 4 regional tracks",
    steps: [
      {
        index: "01",
        title: "Approve legal & invoice layouts",
        detail: "Unblock regional templates before touching settlement endpoints.",
        span: "May 6 – May 19",
        color: "ink",
      },
      {
        index: "02",
        title: "Balance backend capacity",
        detail: "Check Workload view when tax engine and SEPA retries overlap.",
        span: "May 15 – Jun 1",
        color: "coral",
      },
      {
        index: "03",
        title: "Reconcile pilot accounts",
        detail: "Run shadow ledger checks prior to general availability.",
        span: "Jun 1 – Jun 12",
        color: "cobalt",
      },
    ],
    bars: [
      { label: "Legal & PDF Grid", startPct: 4, widthPct: 30, color: "yellow" },
      { label: "Tax Engine & IBAN", startPct: 26, widthPct: 40, color: "cobalt" },
      { label: "SEPA Retries", startPct: 46, widthPct: 24, color: "coral" },
      { label: "Pilot Reconciliation", startPct: 66, widthPct: 30, color: "teal" },
    ],
  },
];

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "For small product squads testing live timeline planning.",
    monthlyPrice: 0,
    annualPrice: 0,
    ctaLabel: "Launch live demo",
    features: [
      "Up to 5 team members",
      "3 active project timelines",
      "Dependency lines and milestone diamonds",
      "Week and month zoom scales",
      "Editable sample schedules",
    ],
  },
  {
    id: "team",
    name: "Team",
    tagline: "For shipping teams coordinating engineering, design, and QA.",
    monthlyPrice: 14,
    annualPrice: 11,
    badge: "Most popular",
    highlight: true,
    ctaLabel: "Try Team workspace",
    features: [
      "Unlimited projects, phases, and milestones",
      "Team workload & weekly capacity lanes",
      "At-risk task filters",
      "Read-only viewer role",
      "Custom track colors and status filters",
    ],
  },
  {
    id: "studio",
    name: "Studio",
    tagline: "For multi-squad organizations and client delivery studios.",
    monthlyPrice: 26,
    annualPrice: 21,
    ctaLabel: "Estimate Studio plan",
    features: [
      "Team project directory",
      "Conflict review before saving",
      "Role-based editing permissions",
      "Local demo accounts",
      "Keyboard timeline controls",
    ],
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-diff",
    question: "How is Relay different from a spreadsheet or generic board?",
    answer:
      "Spreadsheets break the moment a milestone shifts by two days, and Kanban boards hide dates altogether. Relay keeps duration, dependencies, and team capacity on one synchronized grid so everyone sees how a single change reshapes the quarter.",
  },
  {
    id: "faq-dependencies",
    question: "What happens to dependent tasks when a deadline moves?",
    answer:
      "Every linked task draws an explicit connector from predecessor to successor. In the interactive preview above, select any bar and shift its dates to see dependencies re-route immediately and surface tight handoffs.",
  },
  {
    id: "faq-workload",
    question: "Can we monitor team workload alongside the timeline?",
    answer:
      "Yes. Switch the top toolbar from Timeline to Workload to group active bars by assignee, view weekly allocated hours against capacity, and reassign tasks before an engineer or designer gets double-booked.",
  },
  {
    id: "faq-stakeholders",
    question: "How do executives or clients review progress without editing?",
    answer:
      "Sign in with the Atlas Studio viewer account to see saved team schedules without edit controls. In the sample timeline, the Milestones view lists deliverables, dates and owners.",
  },
  {
    id: "faq-mobile",
    question: "Does Relay work cleanly on tablets and phones?",
    answer:
      "Yes. Narrow viewports fold the project sidebar into compact top controls while keeping the aligned Gantt canvas smoothly scrollable with full task inspection and status controls.",
  },
  {
    id: "faq-local",
    question: "Are my edits in this live preview saved anywhere externally?",
    answer:
      "No. Everything in this concept demo — adding tasks, shifting bars, reassigning owners, or estimating seat pricing — stays strictly inside your current browser session with no external storage or tracking.",
  },
];
