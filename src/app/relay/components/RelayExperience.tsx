"use client";

import { price as quote } from "@/lib/calendar";
import { Theme } from "@/app/Theme";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  FAQ_ITEMS,
  INITIAL_PROJECTS,
  PRICING_PLANS,
  WORKFLOW_SCENARIOS,
  type RelayProject,
  type TimelineTask,
  type TrackColor,
} from "../data";
import {
  CheckIcon,
  CloseIcon,
  MenuIcon,
  PillarDiagramCapacity,
  PillarDiagramDependencies,
  PillarDiagramViews,
  RelayLogoMark,
} from "./RelayIcons";
import {
  TimelineWorkspace,
  type TimelineZoom,
  type WorkspaceView,
} from "./TimelineWorkspace";
import styles from "../relay.module.css";

type BillingCycle = "monthly" | "annual";
type EstimatorPlanId = "team" | "studio";

function cloneInitialProjects(): RelayProject[] {
  return INITIAL_PROJECTS.map((project) => ({
    ...project,
    tasks: project.tasks.map((task) => ({ ...task })),
  }));
}

function getMiniBarClass(color: TrackColor): string {
  switch (color) {
    case "cobalt":
      return styles.barCobalt;
    case "coral":
      return styles.barCoral;
    case "yellow":
      return styles.barYellow;
    case "ink":
      return styles.barInk;
    case "teal":
      return styles.barTeal;
  }
}

function Modal({ label, dismiss, children }: {
  label: string;
  dismiss: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
        opener.focus();
      } else {
        document.querySelector<HTMLButtonElement>('[aria-controls="relay-mobile-nav"]')?.focus();
      }
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={styles.modalBackdrop}
      aria-labelledby={label}
      onCancel={dismiss}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
          'button:enabled, a[href], input:enabled, select:enabled, textarea:enabled, [tabindex="0"]'
        )).filter((node) => node.tabIndex >= 0 && node.getClientRects().length);
        const first = controls[0];
        const last = controls.at(-1);
        if (first && last && event.target === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}
    >
      {children}
    </dialog>
  );
}

export function RelayExperience() {
  // Shared local interactive workspace state
  const [projects, setProjects] = useState<RelayProject[]>(cloneInitialProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>(INITIAL_PROJECTS[0].id);
  const [activeView, setActiveView] = useState<WorkspaceView>("timeline");
  const [zoom, setZoom] = useState<TimelineZoom>("month");
  const [showDependencies, setShowDependencies] = useState<boolean>(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [taskCounter, setTaskCounter] = useState<number>(1);

  // Page interactive controls
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [demoModalOpen, setDemoModalOpen] = useState<boolean>(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string>(WORKFLOW_SCENARIOS[0].id);
  const [billing, setBilling] = useState<BillingCycle>("annual");
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);

  // Local Estimator modal state
  const [estimatorOpen, setEstimatorOpen] = useState<boolean>(false);
  const [estimatorPlan, setEstimatorPlan] = useState<EstimatorPlanId>("team");
  const [estimatorSeats, setEstimatorSeats] = useState<number>(18);
  const [estimatorConfirmed, setEstimatorConfirmed] = useState<boolean>(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  function handleSelectProject(projectId: string) {
    setActiveProjectId(projectId);
    setSelectedTaskId(null);
  }

  function handleCycleProject() {
    const idx = projects.findIndex((p) => p.id === activeProjectId);
    const next = projects[(idx + 1) % projects.length];
    setActiveProjectId(next.id);
    setSelectedTaskId(null);
  }

  function handleUpdateTask(
    projectId: string,
    taskId: string,
    patch: Partial<TimelineTask>
  ) {
    setProjects((prev) =>
      prev.map((project) =>
        project.id !== projectId
          ? project
          : {
              ...project,
              tasks: project.tasks.map((task) =>
                task.id !== taskId ? task : { ...task, ...patch }
              ),
            }
      )
    );
    setIsDirty(true);
  }

  function handleAddTask(projectId: string, newTask: Omit<TimelineTask, "id">) {
    const id = `local-${taskCounter}`;
    setTaskCounter((count) => count + 1);
    setProjects((prev) =>
      prev.map((project) =>
        project.id !== projectId
          ? project
          : {
              ...project,
              tasks: [...project.tasks, { ...newTask, id }],
            }
      )
    );
    setSelectedTaskId(id);
    setIsDirty(true);
  }

  function handleDeleteTask(projectId: string, taskId: string) {
    setProjects((prev) =>
      prev.map((project) =>
        project.id !== projectId
          ? project
          : {
              ...project,
              tasks: project.tasks.filter((task) => task.id !== taskId),
            }
      )
    );
    setSelectedTaskId((current) => (current === taskId ? null : current));
    setIsDirty(true);
  }

  function handleResetDemo() {
    setProjects(cloneInitialProjects());
    setSelectedTaskId(null);
    setIsDirty(false);
  }

  function jumpToPreviewWithState(options: {
    projectId?: string;
    view?: WorkspaceView;
    dependencies?: boolean;
    selectFirstRisk?: boolean;
    openFullscreen?: boolean;
  }) {
    const targetProjectId = options.projectId ?? activeProjectId;
    if (options.projectId) {
      setActiveProjectId(options.projectId);
    }
    if (options.view) {
      setActiveView(options.view);
    }
    if (options.dependencies !== undefined) {
      setShowDependencies(options.dependencies);
    }
    if (options.selectFirstRisk) {
      const targetProj = projects.find((p) => p.id === targetProjectId) ?? projects[0];
      const riskTask =
        targetProj.tasks.find((task) => task.status === "at-risk") ?? targetProj.tasks[3];
      setSelectedTaskId(riskTask ? riskTask.id : null);
    } else {
      setSelectedTaskId(null);
    }

    if (options.openFullscreen) {
      setDemoModalOpen(true);
    } else {
      const target = document.getElementById("live-preview");
      if (target) {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
      }
    }
  }

  function changeCycle(next: BillingCycle) {
    if (next !== billing) setEstimatorConfirmed(false);
    setBilling(next);
  }

  function openEstimator(plan: EstimatorPlanId) {
    setEstimatorPlan(plan);
    setEstimatorConfirmed(false);
    setEstimatorOpen(true);
  }

  function handleLaunchDemo() {
    setMobileMenuOpen(false);

    setEstimatorOpen(false);
    setDemoModalOpen(true);
  }

  const activeScenario =
    WORKFLOW_SCENARIOS.find((scenario) => scenario.id === activeScenarioId) ??
    WORKFLOW_SCENARIOS[0];

  const activeProject =
    projects.find((project) => project.id === activeProjectId) ?? projects[0];

  const estimatorPlanObj =
    PRICING_PLANS.find((plan) => plan.id === estimatorPlan) ?? PRICING_PLANS[1];
  const {unit: estimatorUnitPrice, monthly: estimatorMonthlyTotal, savings: estimatorAnnualSavings} = quote(estimatorPlanObj,billing,estimatorSeats);

  const workspaceSharedProps = {
    projects,
    activeProjectId,
    onSelectProject: handleSelectProject,
    activeView,
    onChangeView: setActiveView,
    zoom,
    onChangeZoom: setZoom,
    showDependencies,
    onToggleDependencies: () => setShowDependencies((prev) => !prev),
    selectedTaskId,
    onSelectTask: setSelectedTaskId,
    onUpdateTask: handleUpdateTask,
    onAddTask: handleAddTask,
    onDeleteTask: handleDeleteTask,
    isDirty,
    onResetDemo: handleResetDemo,
  };

  return (
    <div id="top">
      <a href="#main-content" className={styles.skipLink}>
        Skip to content
      </a>

      {/* Sticky Swiss Top Header */}
      <header className={styles.header}>
        <div className={`${styles.container} ${styles.headerInner}`}>
          <a href="#top" className={styles.brandLink} aria-label="Relay home">
            <RelayLogoMark size={28} />
            <span className={styles.wordmark}>Relay</span>
          </a>

          <nav className={styles.desktopNav} aria-label="Primary navigation">
            <a href="#product" className={styles.navLink}>
              Product
            </a>
            <a href="#workflows" className={styles.navLink}>
              Workflows
            </a>
            <a href="#pricing" className={styles.navLink}>
              Pricing
            </a>
            <a href="#faq" className={styles.navLink}>
              FAQ
            </a>
          </nav>

          <Theme />
          <div className={styles.headerActions}>
            <Link href="/sign-in" className={styles.btnGhost}>Sign in</Link>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={handleLaunchDemo}
            >
              Launch live demo
            </button>
          </div>

          <button
            type="button"
            className={styles.menuButton}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="relay-mobile-nav"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <CloseIcon size={18} /> : <MenuIcon size={20} />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <>
          <div
            className={styles.mobileBackdrop}
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <nav
            id="relay-mobile-nav"
            className={styles.mobileDrawer}
            aria-label="Mobile navigation"
          >
            <div>
              <div className={styles.mobileDrawerHeader}>
                <span className={styles.brandLink}>
                  <RelayLogoMark size={24} />
                  <span className={styles.wordmark}>Relay</span>
                </span>
                <button
                  type="button"
                  className={styles.iconSquareBtn}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                >
                  <CloseIcon size={16} />
                </button>
              </div>
              <div className={styles.mobileNavList}>
                <a
                  href="#live-preview"
                  className={styles.mobileNavLink}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Live timeline
                </a>
                <a
                  href="#product"
                  className={styles.mobileNavLink}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Product
                </a>
                <a
                  href="#workflows"
                  className={styles.mobileNavLink}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Workflows
                </a>
                <a
                  href="#pricing"
                  className={styles.mobileNavLink}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Pricing
                </a>
                <a
                  href="#faq"
                  className={styles.mobileNavLink}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  FAQ
                </a>
              </div>
            </div>

            <div className={styles.mobileDrawerActions}>
              <Link href="/sign-in" className={styles.btnSecondary}>Sign in to workspace</Link>
              <button
                type="button"
                className={`${styles.btnPrimary} ${styles.btnLarge}`}
                onClick={handleLaunchDemo}
              >
                Launch live demo
              </button>
            </div>
          </nav>
        </>
      ) : null}

      <main id="main-content">
        {/* HERO + CENTERPIECE INTERACTIVE TIMELINE ABOVE THE FOLD */}
        <section className={styles.heroSection}>
          <div className={styles.container}>
            <div className={styles.heroCopy}>
              <h1 className={styles.heroHeadline}>
                Project timelines built for shipping teams.
              </h1>
              <p className={styles.heroSubcopy}>
                Plan quarters, connect handoffs, and balance team capacity on one live
                Gantt grid. <Link className="entryLink" href="/sign-in">Sign in to save a project.</Link>
              </p>
              <div className={styles.heroActions}>
                <button
                  type="button"
                  className={`${styles.btnPrimary} ${styles.btnLarge}`}
                  onClick={handleLaunchDemo}
                >
                  Launch live demo
                </button>
                <button
                  type="button"
                  className={`${styles.btnSecondary} ${styles.btnLarge}`}
                  onClick={handleCycleProject}
                >
                  Switch project ({activeProject.code})
                </button>
              </div>
            </div>

            <div id="live-preview" className={styles.heroCenterpieceWrap}>
              <TimelineWorkspace
                {...workspaceSharedProps}
                onOpenFullscreen={handleLaunchDemo}
              />
            </div>
          </div>
        </section>

        {/* SECTION 2: ARCHITECTURAL CAPABILITIES */}
        <section id="product" className={styles.sectionLight}>
          <div className={styles.container}>
            <div className={styles.sectionSplitHeader}>
              <div>
                <h2 className={styles.sectionHeading}>
                  One schedule across every discipline.
                </h2>
                <p className={styles.sectionLead}>
                  Design reviews, backend milestones, and QA sign-offs share the same date
                  ruler. Change one bar and the impact is visible before standup.
                </p>
              </div>

              <div className={styles.pillarGrid}>
                <article className={styles.pillarCard}>
                  <div className={styles.pillarVisual}>
                    <PillarDiagramDependencies />
                  </div>
                  <h3 className={styles.pillarTitle}>Explicit dependency chains</h3>
                  <p className={styles.pillarBody}>
                    Connect upstream specs to engineering and release gates so every tight
                    handoff stands out in cobalt or coral.
                  </p>
                  <button
                    type="button"
                    className={styles.inlineActionBtn}
                    onClick={() =>
                      jumpToPreviewWithState({
                        view: "timeline",
                        dependencies: true,
                        selectFirstRisk: true,
                      })
                    }
                  >
                    Inspect risk chain
                  </button>
                </article>

                <article className={styles.pillarCard}>
                  <div className={styles.pillarVisual}>
                    <PillarDiagramCapacity />
                  </div>
                  <h3 className={styles.pillarTitle}>Honest team capacity</h3>
                  <p className={styles.pillarBody}>
                    Compare weekly assigned hours against each person&apos;s real capacity
                    and reassign tasks in two clicks.
                  </p>
                  <button
                    type="button"
                    className={styles.inlineActionBtn}
                    onClick={() => jumpToPreviewWithState({ view: "workload" })}
                  >
                    Open workload view
                  </button>
                </article>

                <article className={styles.pillarCard}>
                  <div className={styles.pillarVisual}>
                    <PillarDiagramViews />
                  </div>
                  <h3 className={styles.pillarTitle}>Instant stakeholder views</h3>
                  <p className={styles.pillarBody}>
                    Switch between Gantt bars, team load, and a clean milestone ledger
                    without exporting slides.
                  </p>
                  <button
                    type="button"
                    className={styles.inlineActionBtn}
                    onClick={() => jumpToPreviewWithState({ view: "milestones" })}
                  >
                    Open milestone ledger
                  </button>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: INK-BLACK WORKFLOW SCENARIOS */}
        <section id="workflows" className={styles.sectionDark}>
          <div className={styles.container}>
            <div className={styles.darkHeaderRow}>
              <h2 className={styles.sectionHeadingLight}>
                Structured for multi-track delivery.
              </h2>

              <div
                className={styles.tabList}
                role="tablist"
                aria-label="Workflow scenarios"
                onKeyDown={(event) => {
                  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                  event.preventDefault();
                  const idx = WORKFLOW_SCENARIOS.findIndex((s) => s.id === activeScenario.id);
                  const nextIdx =
                    event.key === "ArrowRight"
                      ? (idx + 1) % WORKFLOW_SCENARIOS.length
                      : (idx - 1 + WORKFLOW_SCENARIOS.length) % WORKFLOW_SCENARIOS.length;
                  setActiveScenarioId(WORKFLOW_SCENARIOS[nextIdx].id);
                }}
              >
                {WORKFLOW_SCENARIOS.map((scenario) => {
                  const isActive = scenario.id === activeScenario.id;
                  return (
                    <button
                      key={scenario.id}
                      id={`tab-${scenario.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`panel-${scenario.id}`}
                      className={`${styles.tabBtn} ${isActive ? styles.tabBtnActive : ""}`}
                      onClick={() => setActiveScenarioId(scenario.id)}
                    >
                      {scenario.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              id={`panel-${activeScenario.id}`}
              role="tabpanel"
              aria-labelledby={`tab-${activeScenario.id}`}
              className={styles.workflowPanel}
            >
              <div>
                <h3 className={styles.workflowHeadline}>{activeScenario.headline}</h3>
                <p className={styles.workflowSummary}>{activeScenario.summary}</p>
                <div className={styles.workflowCadence}>{activeScenario.cadence}</div>
                <div className={styles.workflowActionWrap}>
                  <button
                    type="button"
                    className={`${styles.btnInverted} ${styles.btnLarge}`}
                    onClick={() =>
                      jumpToPreviewWithState({
                        projectId: activeScenario.projectId,
                        view: "timeline",
                        dependencies: true,
                        openFullscreen: true,
                      })
                    }
                  >
                    Load schedule in live demo
                  </button>
                </div>
              </div>

              <div className={styles.workflowSequence}>
                {activeScenario.steps.map((step) => (
                  <div key={step.index} className={styles.stepRow}>
                    <span className={styles.stepIndex}>{step.index}</span>
                    <div>
                      <h4 className={styles.stepTitle}>{step.title}</h4>
                      <p className={styles.stepDetail}>{step.detail}</p>
                    </div>
                    <span className={styles.stepSpan}>{step.span}</span>
                  </div>
                ))}

                <div className={styles.miniTimelineBox} aria-hidden="true">
                  {activeScenario.bars.map((bar) => (
                    <div key={bar.label} className={styles.miniBarTrack}>
                      <div
                        className={`${styles.miniBarFill} ${getMiniBarClass(bar.color)}`}
                        style={{
                          left: `${bar.startPct}%`,
                          width: `${bar.widthPct}%`,
                        }}
                      >
                        {bar.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: PRICING WITH MONTHLY / ANNUAL TOGGLE */}
        <section id="pricing" className={styles.sectionLight}>
          <div className={styles.container}>
            <div className={styles.pricingHeader}>
              <div>
                <h2 className={styles.sectionHeading}>Simple pricing per seat.</h2>
                <p className={styles.sectionLead}>
                  Compare fictional plans and estimate a budget. No subscription or payment is required.
                </p>
              </div>

              <div
                className={styles.billingToggleWrap}
                role="group"
                aria-label="Billing interval"
              >
                <button
                  type="button"
                  className={`${styles.billingBtn} ${
                    billing === "monthly" ? styles.billingBtnActive : ""
                  }`}
                  aria-pressed={billing === "monthly"}
                  onClick={() => changeCycle("monthly")}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  className={`${styles.billingBtn} ${
                    billing === "annual" ? styles.billingBtnActive : ""
                  }`}
                  aria-pressed={billing === "annual"}
                  onClick={() => changeCycle("annual")}
                >
                  <span>Annual</span>
                  <span className={styles.savePill}>Lower rate</span>
                </button>
              </div>
            </div>

            <div className={styles.pricingGrid}>
              {PRICING_PLANS.map((plan) => {
                const price =
                  billing === "annual" ? plan.annualPrice : plan.monthlyPrice;
                const annualTotal = plan.annualPrice * 12;

                return (
                  <article
                    key={plan.id}
                    className={`${styles.pricingCard} ${
                      plan.highlight ? styles.pricingCardHighlight : ""
                    }`}
                  >
                    <div>
                      <div className={styles.planHeaderRow}>
                        <h3 className={styles.planName}>{plan.name}</h3>
                        {plan.badge ? (
                          <span className={styles.planBadge}>{plan.badge}</span>
                        ) : null}
                      </div>
                      <p className={styles.planTagline}>{plan.tagline}</p>
                    </div>

                    <div className={styles.priceBlock}>
                      <div className={styles.priceRow}>
                        <span className={styles.priceAmount}>${price}</span>
                        <span className={styles.priceUnit}>/ seat / month</span>
                      </div>
                      <p className={styles.priceCadence}>
                        {price === 0
                          ? "Free forever for up to 5 seats"
                          : billing === "annual"
                            ? `$${annualTotal} per seat billed yearly`
                            : "Billed monthly, change seats anytime"}
                      </p>
                    </div>

                    <ul className={styles.featureList}>
                      {plan.features.map((feature) => (
                        <li key={feature} className={styles.featureItem}>
                          <CheckIcon size={15} className={styles.featureCheck} />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <div className={styles.planCtaWrap}>
                      <button
                        type="button"
                        className={
                          plan.highlight
                            ? `${styles.btnPrimary} ${styles.btnLarge}`
                            : `${styles.btnSecondary} ${styles.btnLarge}`
                        }
                        onClick={() => {
                          if (plan.id === "starter") {
                            handleLaunchDemo();
                          } else {
                            openEstimator(plan.id);
                          }
                        }}
                      >
                        {plan.ctaLabel}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 5: USEFUL FAQ */}
        <section id="faq" className={styles.sectionLight}>
          <div className={styles.container}>
            <div className={styles.faqGrid}>
              <div>
                <h2 className={styles.sectionHeading}>
                  Questions before switching schedules.
                </h2>
                <p className={styles.sectionLead}>
                  Straight answers on dependencies, workload balancing, and how this local
                  interactive concept runs.
                </p>
              </div>

              <div className={styles.faqList}>
                {FAQ_ITEMS.map((item) => {
                  const isOpen = openFaqId === item.id;
                  const panelId = `${item.id}-panel`;
                  return (
                    <div key={item.id} className={styles.faqItem}>
                      <h3 className={styles.faqHeading}>
                        <button
                          type="button"
                          className={styles.faqTrigger}
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                        >
                          <span>{item.question}</span>
                          <span className={styles.faqPlus} aria-hidden="true">
                            {isOpen ? "−" : "+"}
                          </span>
                        </button>
                      </h3>
                      {isOpen ? (
                        <p id={panelId} className={styles.faqPanel}>
                          {item.answer}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: COBALT CLOSING BAND */}
        <section className={styles.closingBand}>
          <div className={`${styles.container} ${styles.closingInner}`}>
            <div>
              <h2 className={styles.closingHeading}>
                See your next quarter on one grid.
              </h2>
              <p className={styles.closingSub}>
                Launch the live workspace, nudge a few task bars, and compare timeline and
                team workload side by side.
              </p>
            </div>
            <div className={styles.closingActions}>
              <button
                type="button"
                className={`${styles.btnInverted} ${styles.btnLarge}`}
                onClick={handleLaunchDemo}
              >
                Launch live demo
              </button>
              <button
                type="button"
                className={styles.btnCobaltOutline}
                onClick={() => openEstimator("team")}
              >
                Estimate team seats
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* SWISS FOOTER */}
      <footer className={styles.footer}>
        <div className={styles.container}>
          <div className={styles.footerTop}>
            <div>
              <a href="#top" className={styles.brandLink} aria-label="Relay top">
                <RelayLogoMark size={26} />
                <span className={styles.wordmark}>Relay</span>
              </a>
              <p className={styles.footerAbout}>
                Collaborative project timelines, dependency chains, and capacity lanes for
                product and delivery teams.
              </p>
            </div>

            <div>
              <p className={styles.footerColTitle}>Product</p>
              <ul className={styles.footerLinks}>
                <li>
                  <a href="#live-preview" className={styles.footerLink}>
                    Interactive preview
                  </a>
                </li>
                <li>
                  <a href="#product" className={styles.footerLink}>
                    Capabilities
                  </a>
                </li>
                <li>
                  <a href="#workflows" className={styles.footerLink}>
                    Workflows
                  </a>
                </li>
                <li>
                  <a href="#pricing" className={styles.footerLink}>
                    Pricing
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className={styles.footerColTitle}>Workspace views</p>
              <ul className={styles.footerLinks}>
                <li>
                  <button
                    type="button"
                    className={styles.footerLinkBtn}
                    onClick={() => jumpToPreviewWithState({ view: "timeline" })}
                  >
                    Timeline Gantt
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={styles.footerLinkBtn}
                    onClick={() => jumpToPreviewWithState({ view: "workload" })}
                  >
                    Team workload
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={styles.footerLinkBtn}
                    onClick={() => jumpToPreviewWithState({ view: "milestones" })}
                  >
                    Milestone ledger
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className={styles.footerColTitle}>Try locally</p>
              <ul className={styles.footerLinks}>
                <li>
                  <button
                    type="button"
                    className={styles.footerLinkBtn}
                    onClick={handleLaunchDemo}
                  >
                    Open full-screen demo
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className={styles.footerLinkBtn}
                    onClick={() => openEstimator("studio")}
                  >
                    Seat estimator
                  </button>
                </li>
                <li>
                  <a href="#faq" className={styles.footerLink}>
                    FAQ
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className={styles.footerBottom}>
            <span>© 2026 Relay</span>
            <span>Fictional concept built with AI assistance.</span>
          </div>
        </div>
      </footer>

      {/* MODAL 1: FULL-SCREEN INTERACTIVE LIVE PRODUCT DEMO */}
      {demoModalOpen ? (
        <Modal label="relay-demo-modal-title" dismiss={() => setDemoModalOpen(false)}>
          <div className={styles.demoModalBox}>
            <div className={styles.demoModalBar}>
              <div className={styles.demoModalBarLeft}>
                <span className={styles.demoLiveTag}>Live demo</span>
                <strong id="relay-demo-modal-title">
                  Sample workspace
                </strong>
                <span style={{ opacity: 0.72 }}>
                  Reload to discard sample edits
                </span>
              </div>
              <button
                type="button"
                className={styles.btnInverted}
                style={{ minHeight: "34px", padding: "0 14px", fontSize: "0.82rem" }}
                onClick={() => setDemoModalOpen(false)}
              >
                <CloseIcon size={14} />
                <span>Exit demo</span>
              </button>
            </div>

            <TimelineWorkspace {...workspaceSharedProps} isFullscreen />
          </div>
        </Modal>
      ) : null}

      {/* MODAL 2: LOCAL SEAT & PLAN ESTIMATOR */}
      {estimatorOpen ? (
        <Modal label="relay-estimator-title" dismiss={() => setEstimatorOpen(false)}>
          <div className={styles.dialogCard}>
            <div className={styles.dialogHeader}>
              <div>
                <h2 id="relay-estimator-title" className={styles.dialogTitle}>
                  Estimate {estimatorPlanObj.name} seats
                </h2>
                <p className={styles.dialogSub}>
                  Calculate monthly or annual cost locally. No data is transmitted.
                </p>
              </div>
              <button
                type="button"
                className={styles.iconSquareBtn}
                onClick={() => setEstimatorOpen(false)}
                aria-label="Close seat estimator"
              >
                <CloseIcon size={15} />
              </button>
            </div>

            <div className={styles.nudgeRow}>
              <button
                type="button"
                className={
                  estimatorPlan === "team" ? styles.btnPrimary : styles.btnSecondary
                }
                onClick={() => {
                  setEstimatorPlan("team");
                  setEstimatorConfirmed(false);
                }}
              >
                Team
              </button>
              <button
                type="button"
                className={
                  estimatorPlan === "studio" ? styles.btnPrimary : styles.btnSecondary
                }
                onClick={() => {
                  setEstimatorPlan("studio");
                  setEstimatorConfirmed(false);
                }}
              >
                Studio
              </button>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="relay-seat-slider">
                Active seats: {estimatorSeats}
              </label>
              <input
                id="relay-seat-slider"
                type="range"
                min={5}
                max={120}
                step={1}
                value={estimatorSeats}
                onChange={(event) => {
                  setEstimatorSeats(Number(event.target.value));
                  setEstimatorConfirmed(false);
                }}
                className={styles.rangeInput}
              />
            </div>

            <div className={styles.billingToggleWrap} style={{ alignSelf: "flex-start" }}>
              <button
                type="button"
                className={`${styles.billingBtn} ${
                  billing === "monthly" ? styles.billingBtnActive : ""
                }`}
                onClick={() => changeCycle("monthly")}
              >
                Monthly
              </button>
              <button
                type="button"
                className={`${styles.billingBtn} ${
                  billing === "annual" ? styles.billingBtnActive : ""
                }`}
                onClick={() => changeCycle("annual")}
              >
                Annual (lower rate)
              </button>
            </div>

            <div className={styles.quoteSummaryBox}>
              <div className={styles.quoteRow}>
                <span>
                  {estimatorPlanObj.name} · {estimatorSeats} seats × ${estimatorUnitPrice}
                </span>
                <span>${estimatorMonthlyTotal.toLocaleString("en-US")}/mo</span>
              </div>
              {billing === "annual" ? (
                <div className={styles.quoteRow}>
                  <span>Annual savings vs. monthly</span>
                  <span style={{ color: "var(--r-cobalt)", fontWeight: 700 }}>
                    Save ${estimatorAnnualSavings.toLocaleString("en-US")}/yr
                  </span>
                </div>
              ) : null}
              <div className={`${styles.quoteRow} ${styles.quoteTotal}`}>
                <span>{billing === "annual" ? "Billed annually" : "Billed monthly"}</span>
                <span>
                  $
                  {(billing === "annual"
                    ? estimatorMonthlyTotal * 12
                    : estimatorMonthlyTotal
                  ).toLocaleString("en-US")}
                </span>
              </div>
            </div>

            {estimatorConfirmed ? (
              <div className={styles.localNotice}>
                Estimate prepared locally for {estimatorSeats} {estimatorPlanObj.name} seats.
                No checkout or account data was sent.
              </div>
            ) : null}

            <div className={styles.nudgeRow}>
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => setEstimatorConfirmed(true)}
              >
                Lock local quote
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                onClick={handleLaunchDemo}
              >
                Open live demo
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

    </div>
  );
}
