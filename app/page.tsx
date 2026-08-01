import type { Metadata } from "next";
import Link from "next/link";

import { PublicFooter, PublicNav } from "@/components/public-shell";
import { PackageAvailabilitySummary } from "@/components/package-availability-summary";
import { WorkerSystemExplorer } from "@/components/worker-system-explorer";
import { pricingPlans, type PlanSlug } from "@/lib/site-data";

import styles from "./home.module.css";

export const metadata: Metadata = {
  title: "AI Workers Built Around Your Business | CapriLinks",
  description:
    "CapriLinks deploys connected AI Workers across customer communication, lead handling, follow-up, scheduling, CRM support, and business workflows."
};

const outcomes = [
  ["Be available", "Answer and recover", "Calls, messages, after-hours demand, and missed opportunities stay connected."],
  ["Understand demand", "Capture and qualify", "Workers collect the context needed to separate real opportunities from noise."],
  ["Follow through", "Route and continue", "The right person receives the request, and follow-up does not depend on memory."],
  ["Move operations", "Schedule and automate", "Higher-level Workers can support scheduling, CRM updates, and repeatable workflows."]
] as const;

// Worker names below are the five founder-locked canonical Workers
// (docs/caprilinks-phase0-reconciliation-2026-07.md §3, lib/workers/registry.ts).
// Older per-capability titles (Front Desk Worker, Missed Call Worker, Lead
// Worker, Task Worker, and similar) are retired from customer-facing copy.
const solutions = [
  {
    index: "01",
    title: "Help customers reach the business.",
    body: "Answer after a missed call, capture the callback essentials, and give customers a professional next step when the team is unavailable.",
    workers: ["AI Receptionist"],
    href: "/solutions/communication-hub"
  },
  {
    index: "02",
    title: "Turn contact into a qualified opportunity.",
    body: "Collect the request, confirm the details, and support customers already in the business with approved answers and routine resolution.",
    workers: ["AI Receptionist", "AI Customer Care Representative"],
    href: "/solutions/ai-front-desk"
  },
  {
    index: "03",
    title: "Keep work from stalling after contact.",
    body: "Continue approved follow-up, coordinate CRM and task handoffs, and route work to the right person.",
    workers: ["AI Follow-Up Representative", "AI Office Manager", "AI Dispatcher"],
    href: "/solutions/ai-business-operations"
  }
] as const;

const profilePrinciples = [
  ["Business-specific knowledge", "Services, FAQs, policies, locations, staff, and source priorities shape how Workers respond.", "Grounded"],
  ["Communication rules", "Tone, handoff behavior, approved answers, and ‘never promise’ boundaries stay defined.", "Controlled"],
  ["Operational routing", "Hours, locations, team roles, urgency, and escalation determine where the work goes.", "Connected"],
  ["Human oversight", "Workers can hand off, alert, or stop when a decision belongs to a real person.", "Available"]
] as const;

// Partial, not a full Record<PlanSlug, ...>: pricingPlans only ever contains
// standard/pro/enterprise entries at runtime, but PlanSlug's type also
// includes the retired "pro_plus" (kept only for lib/workers/registry.ts's
// legacy entries -- docs/caprilinks-phase0-reconciliation-2026-07.md §2).
// The fallback below covers that case defensively without inventing display
// copy for a package that is never actually rendered here.
const planHighlights: Partial<Record<PlanSlug, { heading: string; body: string; linkLabel: string }>> = {
  standard: {
    heading: "Current managed AI Receptionist release",
    body: "Standard has one Worker currently available through managed activation: AI Receptionist. AI Customer Care Representative remains in the package roster but is planned and not currently available.",
    linkLabel: "Review current Standard offer"
  },
  pro: {
    heading: "Future five-Worker roster",
    body: "Pro has one Worker currently available and four planned Workers. Pro is not currently available for general purchase.",
    linkLabel: "Register interest in Pro"
  },
  enterprise: {
    heading: "Contract-defined operations",
    body: "Roster roles, production availability, integrations, and customer activation are scoped and confirmed in writing; no Worker is operational by package name alone.",
    linkLabel: "Talk to us about Enterprise"
  }
};

export default function LandingPage() {
  return (
    <div className={styles.site}>
      <PublicNav homepage />
      <main id="main-content">
        <section className={styles.hero}>
          <div className={`${styles.wrap} ${styles.heroGrid}`}>
            <div className={styles.heroCopy}>
              <p className={styles.heroPill}><i aria-hidden />A connected workforce of AI Workers</p>
              <h1>AI Workers built around<span>how your business runs.</span></h1>
              <p className={styles.heroLead}>CapriLinks connects AI Workers to customer communication and daily operations, helping teams respond, follow through, and keep work moving.</p>
              <div className={styles.actions}>
                <Link href="#solutions" className={`${styles.button} ${styles.buttonGold}`}>Explore solutions</Link>
                <Link href="#profile" className={styles.button}>See the Worker system</Link>
              </div>
              <div className={styles.heroNotes}>
                <span>Built from your business rules</span>
                <span>Connected across locations and teams</span>
                <span>Human control stays in place</span>
              </div>
            </div>
            <div id="worker-system" className={styles.systemPanel}><WorkerSystemExplorer /></div>
          </div>

          <div className={styles.outcomeStrip}>
            <div className={`${styles.wrap} ${styles.outcomeGrid}`}>
              {outcomes.map(([eyebrow, title, body]) => (
                <article key={eyebrow} className={styles.outcomeCard}>
                  <span>{eyebrow}</span><b>{title}</b><p>{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="solutions" className={styles.section}>
          <div className={styles.wrap}>
            <header className={styles.sectionHead}>
              <p className={styles.eyebrow}>Solutions</p>
              <h2>Start with the problem. Add the right Workers.</h2>
              <p>CapriLinks is not one narrow feature. It is a flexible Worker system that can support the customer-facing and operational gaps holding a business back.</p>
            </header>
            <div className={styles.solutions}>
              {solutions.map((solution) => (
                <Link key={solution.index} href={solution.href} className={styles.solution}>
                  <span className={styles.solutionIndex}>{solution.index}</span>
                  <h3>{solution.title}</h3>
                  <p>{solution.body}</p>
                  <span className={styles.workerChips}>
                    {solution.workers.map((worker) => <span key={worker} className={styles.workerChip}>{worker}</span>)}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section id="profile" className={styles.section}>
          <div className={`${styles.wrap} ${styles.profileGrid}`}>
            <article className={styles.profileCopy}>
              <div>
                <p className={styles.eyebrow}>The CapriLinks advantage</p>
                <h2>One business profile keeps every Worker aligned.</h2>
                <p>Workers do not operate from generic prompts. They use the business&apos;s approved services, hours, policies, people, locations, escalation paths, and communication rules as one connected source of truth.</p>
              </div>
              <Link href="#deployment" className={`${styles.button} ${styles.buttonGold}`}>Choose your deployment depth</Link>
            </article>
            <div className={styles.profileBoard}>
              {profilePrinciples.map(([title, body, state], index) => (
                <article key={title} className={styles.profileRow}>
                  <span className={styles.profileIndex}>0{index + 1}</span>
                  <h3>{title}</h3><p>{body}</p><span className={styles.profileState}>{state}</span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="deployment" className={styles.section}>
          <div className={styles.wrap}>
            <header className={styles.sectionHead}>
              <p className={styles.eyebrow}>Package roster and availability</p>
              <h2>Start with the current managed release. Review planned expansion separately.</h2>
              <p>Roster ownership, current production availability, and activation for an individual customer are separate states.</p>
            </header>
            <div className={styles.deploymentGrid}>
              {pricingPlans.map((plan) => {
                const detail = planHighlights[plan.slug] ?? planHighlights.standard;
                if (!detail) return null;
                return (
                  <article key={plan.slug} className={styles.deploymentCard}>
                    <div className={styles.deploymentTop}>
                      <h3>{plan.name}</h3>
                      <p>
                        {plan.monthlyPrefix ? `${plan.monthlyPrefix} ` : ""}{plan.monthly.replace("/mo", "")}
                        {plan.commercialStatus === "managed_release" ? <><br /><span>/ month</span></> : null}
                      </p>
                    </div>
                    <h4>{detail.heading}</h4><p>{detail.body}</p>
                    <PackageAvailabilitySummary plan={plan} tone="dark" compact />
                    <Link href={plan.selfServe ? `/setup?plan=${plan.slug}` : `/contact?interest=${plan.slug}`}>{detail.linkLabel} →</Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="contact" className={styles.finalCta}>
          <div className={`${styles.wrap} ${styles.finalInner}`}>
            <h2>Build the workforce<span>your business needs next.</span></h2>
            <p>CapriLinks helps identify the gaps, deploy the right AI Workers, connect them to how the business actually operates, and keep people in control.</p>
            <div className={styles.finalActions}>
              <Link href="/packages" className={`${styles.button} ${styles.buttonGold}`}>Find your solution</Link>
              <Link href="/contact" className={styles.button}>Talk to CapriLinks</Link>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
