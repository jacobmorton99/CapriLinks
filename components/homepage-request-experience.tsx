"use client";

import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

import { packageDemos } from "@/components/package-demo-explorer";
import { PackageSelectLink } from "@/components/package-select-link";
import { getPricingPlan, type PlanSlug } from "@/lib/site-data";

import styles from "@/app/home.module.css";

const packageOrder: PlanSlug[] = ["standard", "pro", "enterprise"];
const panelId = "homepage-request-panel";

export function HomepageRequestExperience() {
  const [activeSlug, setActiveSlug] = useState<PlanSlug>("pro");
  const activeDemo = packageDemos[activeSlug];
  const activePlan = getPricingPlan(activeSlug);

  if (!activePlan) return null;

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % packageOrder.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + packageOrder.length) % packageOrder.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = packageOrder.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    const nextSlug = packageOrder[nextIndex];
    setActiveSlug(nextSlug);
    document.getElementById(`homepage-request-tab-${nextSlug}`)?.focus();
  }

  return (
    <aside className={styles.experiencePanel} aria-label="AI Worker customer request experience">
      <div className={styles.experienceTop}>
        <span className={styles.experienceLive}>
          <i aria-hidden />
          See an AI Worker handle a request
        </span>
        <span>No call or message is sent</span>
      </div>

      <div className={styles.experienceTabs} role="tablist" aria-label="Choose a package example">
        {packageOrder.map((slug, index) => {
          const demo = packageDemos[slug];
          const selected = slug === activeSlug;

          return (
            <button
              key={slug}
              id={`homepage-request-tab-${slug}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              className={selected ? styles.experienceTabActive : undefined}
              onClick={() => setActiveSlug(slug)}
              onKeyDown={(event) => moveTab(event, index)}
            >
              <span>{demo.name}</span>
              <small>{demo.depth}</small>
            </button>
          );
        })}
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`homepage-request-tab-${activeSlug}`}
        tabIndex={0}
        className={styles.experienceBody}
      >
        <div className={styles.requestCard}>
          <div>
            <span>{activeDemo.name} AI Worker</span>
            <b>{activePlan.callerRole}</b>
            <small>{activeDemo.scenarioLabel}</small>
          </div>
          <blockquote>&ldquo;{activeDemo.customerRequest}&rdquo;</blockquote>
        </div>

        <div className={styles.experienceSteps}>
          {activeDemo.steps.map((step, index) => {
            const Icon = step.icon;

            return (
              <div key={step.title} className={styles.experienceStep}>
                <div className={styles.experienceStepIcon}>
                  <Icon aria-hidden />
                </div>
                <div>
                  <span>0{index + 1}</span>
                  <b>{step.title}</b>
                  <p>{step.description}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.experienceOutcomeGrid}>
          {activeDemo.outcomes.map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <b>{value}</b>
            </div>
          ))}
        </div>

        <div className={styles.humanControl}>
          <ShieldCheck aria-hidden />
          <div>
            <span>Human control</span>
            <p>{activeDemo.humanNextStep}</p>
          </div>
        </div>

        <div className={styles.experienceFooter}>
          <p>
            <CheckCircle2 aria-hidden />
            Exact answers, routing, and boundaries are reviewed before activation.
          </p>
          <PackageSelectLink
            planSlug={activeSlug}
            href={`/setup?plan=${activeSlug}`}
            className={styles.experienceLink}
          >
            Experience {activeDemo.name} Workers with my business
            <ArrowRight aria-hidden />
          </PackageSelectLink>
        </div>
      </div>
    </aside>
  );
}
