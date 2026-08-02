import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, MapPin, Phone, ShieldCheck } from "lucide-react";

import { PackageSelectLink } from "@/components/package-select-link";
import { WorkerRoster } from "@/components/worker-roster";
import { PublicFooter, PublicNav } from "@/components/public-shell";
import {
  ORDER_USAGE_DISCLOSURES,
  PER_LOCATION_RULE,
  PUBLIC_CUSTOMER_JOURNEY,
  PUBLIC_JOURNEY_FOOTNOTE
} from "@/lib/customer-journey";
import { pricingPlans } from "@/lib/site-data";
import type { WorkerDefinition } from "@/lib/workers/registry";

import styles from "./home.module.css";

export const metadata: Metadata = {
  title: "Virtual Front Office for Businesses That Serve Customers | CapriLinks",
  description:
    "CapriLinks is a managed virtual front office built from five defined AI Worker roles, with clear package assignments, responsibilities, and human-control boundaries."
};

const workerOverview: readonly WorkerDefinition[] =
  pricingPlans.find((plan) => plan.slug === "pro")?.workers ?? [];

const profileRows = [
  {
    title: "Approved business knowledge",
    body: "Services, hours, policies, locations, staff, and reviewed sources shape every response."
  },
  {
    title: "Communication boundaries",
    body: "Tone, approved answers, collection rules, and “never promise” limits stay explicit."
  },
  {
    title: "Routing and escalation",
    body: "Location, urgency, team ownership, and verified handoff paths determine where work goes."
  },
  {
    title: "Customer approval",
    body: "You review responsibilities, responses, escalation, and handoff behavior before activation."
  }
] as const;

const fitFacts = [
  {
    icon: MapPin,
    label: "Built for customer-serving businesses",
    value: "For businesses where calls, requests, scheduling, and follow-up directly shape the customer experience."
  },
  {
    icon: Phone,
    label: "Starting channel",
    value: "The verified public capability begins with an approved inbound phone path. Messaging is not advertised as launch-ready."
  },
  {
    icon: ShieldCheck,
    label: "System connections",
    value: "No booking, transfer, CRM, scheduling, or dispatch action is claimed until a real connection and approval path exist."
  },
  {
    icon: Check,
    label: "Activation control",
    value: "Configuration, testing, internal verification, and your approval happen before go-live."
  }
] as const;

const faqs = [
  {
    question: "What is an AI Worker?",
    answer:
      "An AI Worker is a defined business role in the CapriLinks virtual front office. Each role owns a different part of customer-facing work, with its responsibilities and boundaries stated up front."
  },
  {
    question: "Which Workers come with Standard and Pro?",
    answer:
      "Standard includes the AI Receptionist and AI Customer Care Representative. Pro includes everything in Standard and adds the AI Follow-Up Representative, AI Office Manager, and AI Dispatcher."
  },
  {
    question: "What requires business approval or a person?",
    answer:
      "Prices, diagnoses, availability, appointments, transfers, service commitments, exceptions, and any action without a verified tool or approval path stay with an authorized person."
  },
  {
    question: "Does CapriLinks replace employees?",
    answer:
      "No. CapriLinks gives specific digital responsibilities to clearly bounded Workers. People still own judgment, commitments, exceptions, physical work, and every action that is not verified and approved."
  },
  {
    question: "Does payment make the Workers live immediately?",
    answer:
      "No. Payment begins managed setup. CapriLinks configures the included Workers, you review and test them, internal verification is completed, and you authorize activation."
  },
  {
    question: "How do locations, included usage, and overages work?",
    answer:
      "The monthly subscription and any activation fee apply to one location. The exact included allowance and any overage unit and rate are shown in the order you review before payment."
  }
] as const;

export default function LandingPage() {
  return (
    <div className={styles.site}>
      <PublicNav homepage />

      <main id="main-content">
        <section className={styles.hero}>
          <div className={`${styles.wrap} ${styles.heroGrid}`}>
            <div className={styles.heroCopy}>
              <div
                className={styles.heroWordmark}
                aria-label="CapriLinks — Connections That Elevate"
                data-testid="homepage-wordmark-lockup"
              >
                <div className={styles.heroWordmarkName} aria-hidden="true">
                  <span>CAPRI</span>
                  <strong>LINKS</strong>
                </div>
                <div className={styles.heroWordmarkRule} aria-hidden="true">
                  <i />
                </div>
                <span className={styles.heroWordmarkTagline} aria-hidden="true">
                  Connections That Elevate
                </span>
              </div>
              <h1>Your virtual front office, built around your business.</h1>
              <p
                className={styles.heroLead}
                data-testid="homepage-product-definition"
                aria-label="What CapriLinks provides"
              >
                CapriLinks gives your business defined AI Workers for first contact, customer care,
                follow-up, digital administration, and service coordination—with clear responsibilities
                and human-control boundaries shown before you buy.
              </p>
              <div className={styles.heroActions}>
                <Link href="/packages#package-demo" className={`${styles.btn} ${styles.btnGold}`}>
                  See Your AI Front Office in Action
                  <ArrowRight aria-hidden />
                </Link>
                <Link href="/packages" className={styles.quietLink}>
                  Compare Standard and Pro
                  <ArrowRight aria-hidden />
                </Link>
              </div>
              <p className={styles.heroActionNote}>
                See a bounded customer scenario before creating an account.
              </p>
              <div className={styles.heroFacts} aria-label="Key buying facts">
                <div>
                  <span>Built for</span>
                  <b>Businesses that serve customers</b>
                </div>
                <div>
                  <span>Starting price</span>
                  <b>$599/month per location</b>
                </div>
                <div>
                  <span>Human control</span>
                  <b>Review, test, and approve</b>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.outcomeStrip}>
            <div className={`${styles.wrap} ${styles.workerOffer}`}>
              <div className={styles.workerOfferIntro}>
                <span>Five defined roles</span>
                <h2>One coordinated virtual front office, with a clear owner for each responsibility.</h2>
                <p>
                  The Worker model explains who owns each part of the customer journey, so responsibility
                  never falls between people or systems.
                </p>
              </div>
              <div className={`${styles.outcomeGrid} ${styles.processGrid}`}>
                {workerOverview.map((worker, index) => (
                  <div key={worker.roleId} className={styles.outcomeCard}>
                    <span>0{index + 1} · AI Worker</span>
                    <b>{worker.publicTitle}</b>
                    <p>{worker.ownershipStatement}</p>
                    <small>{worker.publicClaim}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section} id="profile">
          <div className={`${styles.wrap} ${styles.profileSection}`}>
            <div className={styles.profileCopy}>
              <div>
                <span>The operating layer</span>
                <h2>Your virtual front office runs on the business rules you approve.</h2>
                <p>
                  CapriLinks learns your services, hours, policies, people, qualification rules,
                  escalation paths, and communication boundaries. That approved operating knowledge
                  guides every Worker responsibility and keeps the experience tied to how your
                  business actually runs.
                </p>
              </div>
              <Link href="/how-it-works" className={styles.textLink}>
                See the review and approval process
                <ArrowRight aria-hidden />
              </Link>
            </div>

            <div className={styles.profileBoard}>
              {profileRows.map((row, index) => (
                <div key={row.title} className={styles.profileRow}>
                  <div className={styles.profileIndex}>0{index + 1}</div>
                  <div>
                    <h3>{row.title}</h3>
                    <p>{row.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={`${styles.wrap} ${styles.fitBand}`}>
            <div className={styles.fitIntro}>
              <span>Know the fit early</span>
              <h3>Clear requirements before an account or payment.</h3>
            </div>
            <div className={styles.fitGrid}>
              {fitFacts.map((fact) => {
                const Icon = fact.icon;
                return (
                  <div key={fact.label} className={styles.fitFact}>
                    <Icon aria-hidden />
                    <span>{fact.label}</span>
                    <p>{fact.value}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className={styles.section} id="deployment">
          <div className={styles.wrap}>
            <div className={styles.sectionHead}>
              <div className={styles.eyebrow}>Packages &amp; Pricing</div>
              <h2>Choose how much front-office responsibility CapriLinks takes on.</h2>
              <p>
                Standard includes the AI Receptionist and AI Customer Care Representative. Pro adds the
                AI Follow-Up Representative, AI Office Manager, and AI Dispatcher. Expand each Worker to
                see what it owns, its responsibilities, and the actions that stay with your people.
              </p>
            </div>

            <div className={styles.deploymentGrid}>
              {pricingPlans.map((plan) => (
                <article key={plan.slug} className={styles.deployment}>
                  <div className={styles.deploymentTop}>
                    <div>
                      <span>
                        {plan.slug === "enterprise"
                          ? "AI Receptionist + scoped Workers"
                          : plan.callerRole}
                      </span>
                      <h3>{plan.name}</h3>
                    </div>
                    {!plan.selfServe ? <b>Reviewed path</b> : null}
                  </div>
                  <div className={styles.deploymentPrice}>
                    <strong>
                      {plan.monthlyPrefix ? `${plan.monthlyPrefix} ` : ""}
                      {plan.monthly.replace("/mo", "")}
                    </strong>
                    <span>/ month / location</span>
                    <small>{plan.setup} one-time</small>
                  </div>
                  <div className={styles.deploymentWorkers}>
                    <span>
                      {plan.commercialStatus === "contract_defined" ? "Worker scope" : "Included AI Workers"}
                    </span>
                    {plan.commercialStatus === "contract_defined" ? (
                      <p>Scoped and confirmed in your written engagement.</p>
                    ) : (
                      <WorkerRoster plan={plan} tone="dark" />
                    )}
                  </div>
                  {/*
                    Acquisition path follows the internal commercial control, never a
                    uniform /setup link: only a self-serve package may reach checkout.
                    Pro and Enterprise route to a scoped conversation instead.
                  */}
                  <PackageSelectLink
                    planSlug={plan.slug}
                    href={plan.selfServe ? `/setup?plan=${plan.slug}` : `/contact?interest=${plan.slug}`}
                    className={plan.slug === "pro" ? `${styles.btn} ${styles.btnGold}` : styles.btn}
                  >
                    {plan.selfServe
                      ? `Get Started with ${plan.name}`
                      : plan.slug === "pro"
                        ? "Talk to Sales About Pro"
                        : "Contact Sales"}
                    <ArrowRight aria-hidden />
                  </PackageSelectLink>
                </article>
              ))}
            </div>

            <div className={styles.commercialDisclosure}>
              <div>
                <span>Per-location rule</span>
                <p>{PER_LOCATION_RULE}</p>
              </div>
              <div>
                <span>Included usage</span>
                <p>{ORDER_USAGE_DISCLOSURES.includedUsage}</p>
              </div>
              <div>
                <span>Overage rules</span>
                <p>{ORDER_USAGE_DISCLOSURES.overage}</p>
              </div>
            </div>
          </div>
        </section>

        <section className={`${styles.section} ${styles.journeySection}`} id="journey">
          <div className={styles.wrap}>
            <div className={styles.sectionHead}>
              <div className={styles.eyebrow}>Getting started</div>
              <h2>From signup to live in four steps.</h2>
              <p>
                A guided path, not another account to configure alone. Nothing goes live until
                you have reviewed it, tested it, and approved it.
              </p>
            </div>

            <ol className={styles.journeyGrid}>
              {PUBLIC_CUSTOMER_JOURNEY.map((stage, index) => (
                <li key={stage.title}>
                  <span>0{index + 1}</span>
                  <h3>{stage.title}</h3>
                  <p>{stage.description}</p>
                </li>
              ))}
            </ol>

            <p className={styles.journeyFootnote}>{PUBLIC_JOURNEY_FOOTNOTE}</p>
          </div>
        </section>

        <section className={styles.section} id="questions">
          <div className={`${styles.wrap} ${styles.faqLayout}`}>
            <div className={styles.faqIntro}>
              <div className={styles.eyebrow}>Before you choose</div>
              <h2>The questions that should never be buried.</h2>
              <p>CapriLinks earns trust by showing where each package starts, stops, and requires your approval.</p>
            </div>
            <div className={styles.faqList}>
              {faqs.map((faq) => (
                <details key={faq.question}>
                  <summary>{faq.question}</summary>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.final} id="contact">
          <div className={`${styles.wrap} ${styles.finalInner}`}>
            <div>
              <span>See the operating difference</span>
              <h2>
                See how CapriLinks handles
                <strong>a real customer scenario.</strong>
              </h2>
              <p>
                Walk through the response, captured context, next action, and human-control boundary
                for Standard, Pro, and Enterprise before you create an account.
              </p>
            </div>
            <Link href="/packages#package-demo" className={`${styles.btn} ${styles.btnGold}`}>
              See Your AI Front Office in Action
              <ArrowRight aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
