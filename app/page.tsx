import type { Metadata } from "next";
import Link from "next/link";

import { PublicFooter, PublicNav } from "@/components/public-shell";
import { WorkerSystemExplorer } from "@/components/worker-system-explorer";
import { pricingPlans } from "@/lib/site-data";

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

const solutions = [
  {
    index: "01 / Access",
    title: "Help customers reach the business.",
    body: "Answer calls, recover missed contact, continue by message, and give customers a professional next step when the team is unavailable.",
    workers: ["Front Desk Worker", "Missed Call Worker", "Message Worker"],
    href: "/solutions/communication-hub"
  },
  {
    index: "02 / Growth",
    title: "Turn demand into usable opportunities.",
    body: "Capture customer needs, qualify requests, preserve conversation context, and make ownership visible to the team.",
    workers: ["Lead Worker", "Qualification Worker", "Knowledge Worker"],
    href: "/solutions/ai-front-desk"
  },
  {
    index: "03 / Follow-through",
    title: "Keep work from stalling after contact.",
    body: "Support callbacks, replies, reminders, handoffs, task creation, and the next action without relying on scattered notes or memory.",
    workers: ["Follow-Up Worker", "Routing Worker", "Task Worker"],
    href: "/solutions/ai-business-operations"
  },
  {
    index: "04 / Operations",
    title: "Connect communication to the systems behind it.",
    body: "Move qualified work toward scheduling, CRM support, location-specific processes, and repeatable operational workflows.",
    workers: ["Scheduling Worker", "CRM Worker", "Workflow Worker"],
    href: "/solutions"
  }
] as const;

const profilePrinciples = [
  ["Business-specific knowledge", "Services, FAQs, policies, locations, staff, and source priorities shape how Workers respond.", "Grounded"],
  ["Communication rules", "Tone, handoff behavior, approved answers, and ‘never promise’ boundaries stay defined.", "Controlled"],
  ["Operational routing", "Hours, locations, team roles, urgency, and escalation determine where the work goes.", "Connected"],
  ["Human oversight", "Workers can hand off, alert, or stop when a decision belongs to a real person.", "Available"]
] as const;

const planHighlights = {
  standard: {
    heading: "Capture and visibility",
    body: "Deploy Workers around missed-call recovery, customer replies, conversation history, team notifications, and lead capture.",
    linkLabel: "Explore Standard"
  },
  pro: {
    heading: "Conversation handling",
    body: "Add Workers for approved answers, service intake, qualification, human handoff, and the AI voice front desk experience.",
    linkLabel: "Explore Pro"
  },
  pro_plus: {
    heading: "Connected operations",
    body: "Extend Workers into automatic follow-up, scheduling support, CRM support, and repeatable business workflows.",
    linkLabel: "Talk about Pro+"
  }
} as const;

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
              <p className={styles.heroLead}>CapriLinks deploys AI Workers across customer communication and business operations — helping teams answer, capture, qualify, follow up, schedule, update systems, and keep work moving.</p>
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
              <h2>Start with the problem. Deploy the right Workers.</h2>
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
                <h2>One business profile powers every Worker.</h2>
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
              <p className={styles.eyebrow}>Deployment levels</p>
              <h2>Begin with the solution you need. Expand when the business is ready.</h2>
              <p>The plans define how deeply Workers can act across the business. They do not limit what CapriLinks stands for.</p>
            </header>
            <div className={styles.deploymentGrid}>
              {pricingPlans.map((plan) => {
                const detail = planHighlights[plan.slug];
                return (
                  <article key={plan.slug} className={styles.deploymentCard}>
                    <div className={styles.deploymentTop}>
                      <h3>{plan.name}</h3>
                      <p>{plan.monthlyPrefix ? `${plan.monthlyPrefix} ` : ""}{plan.monthly.replace("/mo", "")}<br /><span>/ month</span></p>
                    </div>
                    <h4>{detail.heading}</h4><p>{detail.body}</p>
                    <Link href={plan.selfServe ? `/setup?plan=${plan.slug}` : "/contact"}>{detail.linkLabel} →</Link>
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
