"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";

import styles from "@/app/home.module.css";

const systems = [
  {
    id: "communication",
    tab: "Communication",
    context: "Customer communication",
    kicker: "One connected system",
    title: "Customer demand enters. Workers move it toward action.",
    inputs: [
      ["Calls", "Answered, missed, or after-hours"],
      ["Messages", "Questions, replies, and requests"],
      ["Customer needs", "Service, support, or sales"]
    ],
    outputs: [
      ["Conversations", "Handled with context"],
      ["Leads", "Captured and assigned"],
      ["Next actions", "Clear for the team"]
    ]
  },
  {
    id: "growth",
    tab: "Growth",
    context: "Lead handling and growth",
    kicker: "From interest to ownership",
    title: "Workers turn customer interest into visible, qualified opportunities.",
    inputs: [
      ["New inquiries", "Phone, message, or voice"],
      ["Service requests", "Need, location, and urgency"],
      ["Sales questions", "Fit, scope, and timing"]
    ],
    outputs: [
      ["Qualified leads", "Useful context attached"],
      ["Clear ownership", "Assigned to the right person"],
      ["Follow-up", "The next move stays visible"]
    ]
  },
  {
    id: "operations",
    tab: "Operations",
    context: "Connected business operations",
    kicker: "Communication becomes action",
    title: "Workers carry qualified work into the systems and processes behind it.",
    inputs: [
      ["Qualified requests", "Ready for the next step"],
      ["Customer commitments", "Dates, preferences, and details"],
      ["Internal rules", "Location and workflow logic"]
    ],
    outputs: [
      ["Scheduling support", "Move toward booked time"],
      ["CRM support", "Keep records connected"],
      ["Workflow actions", "Trigger repeatable next steps"]
    ]
  }
] as const;

const coreItems = [
  ["Business AI Profile", "Hours, services, policies, staff, locations, and rules"],
  ["AI Workers", "Specialized roles working from the same source of truth"],
  ["Plan controls", "Only approved capabilities act for the business"]
] as const;

function MapColumn({ title, items, core = false }: { title: string; items: readonly (readonly [string, string])[]; core?: boolean }) {
  return (
    <div className={`${styles.mapColumn} ${core ? styles.mapCore : ""}`}>
      <span className={styles.mapTitle}>{title}</span>
      <div className={styles.mapList}>
        {items.map(([label, description]) => (
          <div key={label} className={styles.mapItem}>
            <b>{label}</b>
            <small>{description}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkerSystemExplorer() {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = systems[activeIndex];

  return (
    <aside className={styles.systemPanel}>
      <div className={styles.systemTop}>
        <div className={styles.systemTopLeft}>
          <span className={styles.liveDot} aria-hidden />
          <span>CapriLinks Worker system</span>
        </div>
        <span>{active.context}</span>
      </div>

      <div className={styles.systemTabs} role="tablist" aria-label="CapriLinks Worker System">
        {systems.map((system, index) => (
          <button
            key={system.id}
            type="button"
            role="tab"
            aria-selected={index === activeIndex}
            className={`${styles.systemTab} ${index === activeIndex ? styles.systemTabActive : ""}`}
            onClick={() => setActiveIndex(index)}
          >
            {system.tab}
          </button>
        ))}
      </div>

      <div className={styles.systemBody}>
        <div className={styles.systemHeading}>
          <span>{active.kicker}</span>
          <h2>{active.title}</h2>
        </div>

        <div className={styles.map}>
          <MapColumn title="What enters" items={active.inputs} />
          <span className={styles.mapArrow} aria-hidden><ArrowRight className="h-4 w-4" /></span>
          <MapColumn title="What powers it" items={coreItems} core />
          <span className={styles.mapArrow} aria-hidden><ArrowRight className="h-4 w-4" /></span>
          <MapColumn title="What moves forward" items={active.outputs} />
        </div>

        <div className={styles.systemFooter}>
          <div className={styles.systemResult}><span>Customer</span><b>Gets a clear next step</b></div>
          <div className={styles.systemResult}><span>Team</span><b>Receives context and ownership</b></div>
          <div className={styles.systemResult}><span>Business</span><b>Moves with less manual coordination</b></div>
        </div>
      </div>
    </aside>
  );
}
