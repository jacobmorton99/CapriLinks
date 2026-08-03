"use client";

import { useActionState, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Save, Send, X } from "lucide-react";

import { profileEditorAction, type ProfileActionState } from "@/app/actions/profile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { isRetiredLegacyPlanCode, packageNameFromPlanCode, planSlugFromCode } from "@/lib/package-identity";
import type { ProfileRevisionView } from "@/lib/profile";

// ─── Row types ────────────────────────────────────────────────────────────────

// `id` is optional and additive — see the Phase 2 identity spike in the
// AI-Guided Profile Setup plan. Rows created through this editor (add
// buttons, quick-add) get a fresh id; rows hydrated from a pre-existing
// revision keep whatever id (or lack of one) they already had. Legacy items
// are never retroactively assigned one.
type HourRow = { id?: string; day: string; value: string };
type ServiceRow = { id?: string; name: string; deliveryType: string; description: string };
type AreaRow = { id?: string; name: string };
type FaqRow = { id?: string; question: string; answer: string };
type PolicyRow = { id?: string; policyType: string; policyCustom: string; description: string };
type StaffRow = { id?: string; name: string; roleCategory: string; roleCustom: string; email: string; phone: string; notificationScope: string; isPrimary: boolean };
type KnowledgeRow = { id?: string; name: string; sourceType: string; url: string };
// "pro_plus" retired as a value here — planSlugFromCode never produces it
// (docs/caprilinks-phase0-reconciliation-2026-07.md §2, §9b item 3 fix).
// "enterprise" is kept for type-parity with lib/site-data.ts's PlanSlug but is
// not granted any elevated capability below — Enterprise entitlements are
// contract-defined and there's no approved database entitlement convention yet.
type SetupPackage = "standard" | "pro" | "enterprise";

function newRowId() {
  return crypto.randomUUID();
}

// ─── Option lists ─────────────────────────────────────────────────────────────

const PRIMARY_GOAL_OPTIONS = [
  "Capture more leads",
  "Answer common customer questions",
  "Capture appointment requests for team follow-up",
  "Capture urgent requests for team follow-up",
  "Improve customer follow-up",
  "General customer communication support",
  "Mixed / custom",
] as const;

const COMM_RULE_OPTIONS = [
  "Always confirm the customer's phone number before ending the conversation",
  "Never quote specific prices; offer to have someone call back with a quote",
  "If timing is not approved, say it needs confirmation and offer a callback",
  "Keep replies brief, professional, and easy to understand",
  "If a customer seems frustrated, acknowledge it and offer to connect them with the team",
] as const;

const ESCAL_RULE_OPTIONS = [
  "Customer mentions an emergency or safety concern",
  "Customer asks to speak with a manager or owner",
  "Customer is angry, threatening, or using inappropriate language",
  "Request is outside our service area",
  "Customer needs same-day service",
  "After-hours urgent request",
] as const;

const REQUEST_TYPE_OPTIONS = [
  "Quote or estimate request",
  "Emergency or urgent request",
  "Scheduling or appointment request",
  "General service question",
  "Existing customer follow-up",
  "Complaint or unhappy customer",
  "Billing or payment question",
  "Job status update"
] as const;

const STAFF_ROLE_OPTIONS = [
  "Owner", "Manager", "Dispatcher", "Admin", "Technician", "Sales", "Support", "Other",
] as const;

const NOTIFICATION_SCOPE_OPTIONS = [
  "All notifications", "Urgent only", "Lead alerts only", "No notifications",
] as const;

const SERVICE_DELIVERY_OPTIONS = [
  "We go to the customer",
  "Customer comes to us",
  "Both",
  "Online / remote",
  "Not sure / varies",
] as const;

const SOURCE_TYPE_OPTIONS = [
  "Website",
  "Google Business Profile",
  "Yelp",
  "Facebook",
  "Instagram",
  "PDF / document",
  "Menu / price list",
  "Other",
] as const;

const POLICY_TYPE_OPTIONS = [
  "Cancellation", "Payment", "Deposit", "Warranty", "Emergency",
  "Insurance", "Refund", "Privacy", "Other",
] as const;

// Prompts only: CapriLinks must never prefill a business policy as fact.
// Customers enter their own approved wording and the profile review remains
// authoritative before the information can be used at runtime.
const POLICY_PROMPTS: Record<string, string> = {
  "Cancellation": "Describe the required notice and any approved fee, if applicable.",
  "Payment": "List accepted payment methods and when payment is due.",
  "Deposit": "State whether a deposit is required and how it is applied.",
  "Warranty": "Enter only your business-approved warranty terms, if any.",
  "Emergency": "Describe verified emergency availability and any approved fee policy.",
  "Insurance": "Enter only verified licensing or insurance information.",
  "Refund": "Describe your approved refund request process and timing.",
  "Privacy": "Describe your approved handling policy or link to the policy.",
  "Other": "",
};

const COMMON_SERVICES: Record<string, string[]> = {
  "HVAC & Climate": ["AC Installation", "AC Repair & Service", "Heating Repair", "Furnace Installation", "Heat Pump Service", "Air Quality Testing", "Duct Cleaning", "Preventive Maintenance", "Thermostat Installation"],
  "Plumbing": ["Drain Cleaning", "Pipe Repair & Replacement", "Water Heater Installation", "Leak Detection & Repair", "Sewer Line Service", "Emergency Plumbing", "Fixture Installation", "Backflow Prevention"],
  "Electrical": ["Panel Upgrades & Repairs", "Outlet & Switch Installation", "Lighting Installation", "Generator Installation", "EV Charger Installation", "Wiring & Rewiring", "Emergency Electrical", "Inspections", "Surge Protection"],
  "Roofing": ["Roof Replacement", "Roof Repair", "Storm Damage Repair", "Gutter Installation & Repair", "Roof Inspection", "Flat & Commercial Roofing", "Emergency Tarping", "Skylight Installation"],
  "Restoration": ["Water Damage Restoration", "Fire & Smoke Damage", "Mold Remediation", "Storm Damage Cleanup", "Sewage Cleanup", "Contents Restoration", "Structural Drying", "Odor Removal"],
  "Cleaning": ["Residential Cleaning", "Commercial Cleaning", "Deep Cleaning", "Move-In / Move-Out Cleaning", "Carpet & Upholstery Cleaning", "Window Cleaning", "Post-Construction Cleanup", "Pressure Washing"],
  "Landscaping & Lawn": ["Lawn Mowing & Maintenance", "Landscaping Design", "Tree Trimming & Removal", "Irrigation Systems", "Mulching & Planting", "Seasonal Cleanup", "Snow Removal", "Hardscaping"],
  "Pest Control": ["General Pest Control", "Termite Treatment", "Rodent Control", "Bed Bug Treatment", "Mosquito & Tick Control", "Wildlife Removal", "Preventive Treatments"],
  "General": ["Free Estimates", "Emergency Services", "Maintenance Plans", "Inspections & Consultations", "Commercial Services", "Residential Services"],
};

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
  "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
  "VA","WA","WV","WI","WY","DC",
] as const;

const REQUEST_TYPES_PREFIX = "Customer request types: ";

// ─── Staff role encoding (" · " separator stores scope + primary in role field)

const ROLE_SEP = " · "; // " · "
const DELIVERY_SEP = " :: ";

function encodeStaffRole(roleCategory: string, roleCustom: string, scope: string, isPrimary: boolean): string {
  const base = roleCategory === "Other" ? (roleCustom.trim() || "Other") : roleCategory;
  const extras: string[] = [];
  if (scope && scope !== "All notifications") extras.push(scope);
  if (isPrimary) extras.push("Primary contact");
  return extras.length > 0 ? `${base}${ROLE_SEP}${extras.join(ROLE_SEP)}` : base;
}

function decodeStaffRole(role: string): { roleCategory: string; roleCustom: string; notificationScope: string; isPrimary: boolean } {
  const parts = role.split(ROLE_SEP).map(s => s.trim());
  const base = parts[0] ?? "";
  const isKnown = (STAFF_ROLE_OPTIONS as readonly string[]).includes(base);
  const scopePart = parts.slice(1).find(p => (NOTIFICATION_SCOPE_OPTIONS as readonly string[]).includes(p));
  return {
    roleCategory: isKnown ? base : (base ? "Other" : ""),
    roleCustom: isKnown ? "" : base,
    notificationScope: scopePart ?? "All notifications",
    isPrimary: parts.includes("Primary contact"),
  };
}

function normalizeSetupPackage(planCode: string | null | undefined): SetupPackage {
  const slug = planSlugFromCode(planCode) ?? "standard";
  // planSlugFromCode never actually produces "pro_plus" (it's retired as a
  // target — see lib/package-identity.ts), but PlanSlug keeps that member for
  // lib/workers/registry.ts's unrelated legacy Worker lookups, so it's still
  // part of the return type here. This narrows it away defensively.
  return slug === "pro_plus" ? "standard" : slug;
}

// Section availability now follows real granted capability (includesPro /
// includesProPlus), not the raw setupPackage slug — this stays consistent with
// the actual form below, including the retired-legacy-plan exception.
function setupBriefSections(includesPro: boolean, includesProPlus: boolean): Array<readonly [string, string]> {
  const base: Array<readonly [string, string]> = [
    ["Business Basics", "Name, website, phone, location, and the main outcome you want."],
    ["Hours & Availability", "When customers can reach you and what happens after hours."],
    ["Services & Coverage", "What you offer and where your team works."],
    ["Customer Requests", "The types of requests to capture, route, and follow up."],
    ["Team Alerts", "Who needs to know when something important happens."]
  ];

  if (includesPro) {
    base.push(["Questions & Policies", "Approved answers and business rules for the AI Receptionist."]);
    base.push(["Qualification & Handoff", "Lead qualification, urgency, and handoff preferences."]);
  }
  if (includesProPlus) {
    base.push(["Advanced Operations", "Workflow, lead tracking, and business-resource setup."]);
  }
  return base;
}

// ─── Serializers ──────────────────────────────────────────────────────────────
// Each `build` function decides both the pipe-delimited line for a row AND
// whether it's included at all (returning null/"" excludes it) — the exact
// same predicate the id sidecar array must follow, so `toRowsWith` derives
// both the row text and the id list from one filter pass instead of two
// independently-maintained filters that could drift apart.

type IdRow = { id?: string };

function toRowsWith<T extends IdRow>(rows: T[], build: (row: T) => string | null | undefined | false) {
  const included: { id?: string; line: string }[] = [];
  for (const row of rows) {
    const line = build(row);
    if (line) included.push({ id: row.id, line });
  }
  return {
    text: included.map(r => r.line).join("\n"),
    ids: JSON.stringify(included.map(r => r.id ?? null)),
  };
}

const buildHour    = (r: HourRow) => (r.day && r.value) ? `${r.day} | ${r.value}` : null;
const buildArea     = (r: AreaRow) => r.name || null;
const buildFaq       = (r: FaqRow) => (r.question && r.answer) ? `${r.question} | ${r.answer}` : null;

const buildService = (r: ServiceRow) => {
  if (!r.name) return null;
  const prefix = r.deliveryType ? `${r.deliveryType}${DELIVERY_SEP}` : "";
  const desc = `${prefix}${r.description}`.trim();
  return [r.name, desc].filter(Boolean).join(" | ");
};

const buildPolicy = (r: PolicyRow) => {
  const name = r.policyType === "Other" ? (r.policyCustom.trim() || "Other") : r.policyType;
  if (!name) return null;
  return [name, r.description].filter(Boolean).join(" | ");
};

const buildStaffMember = (r: StaffRow) => {
  if (!r.name) return null;
  const role = encodeStaffRole(r.roleCategory, r.roleCustom, r.notificationScope, r.isPrimary);
  return [r.name, role, r.email, r.phone].filter(Boolean).join(" | ");
};

const buildSource = (r: KnowledgeRow) => r.name ? [r.name, r.sourceType, r.url].filter(Boolean).join(" | ") : null;

// ─── Hidden field + style constants ──────────────────────────────────────────

function HF({ name, value }: { name: string; value: string }) {
  return <textarea name={name} readOnly value={value} className="hidden" aria-hidden tabIndex={-1} />;
}

const TEXTAREA = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const SELECT   = "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const SELECT_SM = "rounded-md border border-input bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring h-8";

const initialState: ProfileActionState = { message: "", error: false };

// ─── Main editor ──────────────────────────────────────────────────────────────

export function ProfileEditor({ revision, planCode }: { revision: ProfileRevisionView; planCode?: string | null }) {
  const [state, formAction, pending] = useActionState(profileEditorAction, initialState);
  const setupPackage = normalizeSetupPackage(planCode);
  // Retired-legacy (old $399 communication_hub) accounts must not ride the same
  // null-fallback as a brand-new customer into the new, more capable Standard —
  // see isRetiredLegacyPlanCode's doc comment and reconciliation doc §9b item 3.
  const isRetiredLegacy = isRetiredLegacyPlanCode(planCode);
  // Old Pro's capability set became new Standard's; old Pro+'s became new Pro's
  // (docs/caprilinks-phase0-reconciliation-2026-07.md §2). "enterprise" is
  // deliberately excluded from both — no approved DB entitlement convention yet.
  const includesPro = !isRetiredLegacy && (setupPackage === "standard" || setupPackage === "pro");
  const includesProPlus = !isRetiredLegacy && setupPackage === "pro";
  const primaryGoalOptions = !includesPro
    ? PRIMARY_GOAL_OPTIONS.filter((option) => !["Answer common customer questions", "Capture appointment requests for team follow-up"].includes(option))
    : PRIMARY_GOAL_OPTIONS;

  const [advancedOpen, setAdvancedOpen] = useState(
    includesPro && (
      revision.leadQualificationRules.length > 0 ||
      revision.workflowRules.length > 0 ||
      revision.schedulingRules.length > 0 ||
      revision.crmRules.length > 0 ||
      revision.knowledgeSources.length > 0
    )
  );

  // ─── Repeater states ────────────────────────────────────────────────────────

  const [hours, setHours] = useState<HourRow[]>(() =>
    revision.hours.length ? revision.hours.map(h => ({ id: h.id, day: h.day, value: h.value })) : [{ id: newRowId(), day: "", value: "" }]
  );

  const [services, setServices] = useState<ServiceRow[]>(() =>
    revision.services.length
      ? revision.services.map(s => {
          const desc = s.description ?? "";
          const sepIdx = desc.indexOf(DELIVERY_SEP);
          const candidate = sepIdx >= 0 ? desc.substring(0, sepIdx) : "";
          const knownDelivery = (SERVICE_DELIVERY_OPTIONS as readonly string[]).includes(candidate);
          return {
            id: s.id,
            name: s.name,
            deliveryType: knownDelivery ? candidate : "",
            description: knownDelivery ? desc.substring(sepIdx + DELIVERY_SEP.length) : desc,
          };
        })
      : [{ id: newRowId(), name: "", deliveryType: "", description: "" }]
  );

  const [areas, setAreas] = useState<AreaRow[]>(() =>
    revision.serviceAreas.length ? revision.serviceAreas.map(a => ({ id: a.id, name: a.name })) : [{ id: newRowId(), name: "" }]
  );

  const [faqs, setFaqs] = useState<FaqRow[]>(() =>
    revision.faqs.length ? revision.faqs.map(f => ({ id: f.id, question: f.question, answer: f.answer })) : [{ id: newRowId(), question: "", answer: "" }]
  );

  const [policies, setPolicies] = useState<PolicyRow[]>(() =>
    revision.policies.length
      ? revision.policies.map(p => {
          const name = p.name;
          const isKnown = (POLICY_TYPE_OPTIONS as readonly string[]).includes(name);
          return {
            id: p.id,
            policyType: isKnown ? name : "Other",
            policyCustom: isKnown ? "" : name,
            description: p.description ?? "",
          };
        })
      : []
  );

  const [staff, setStaff] = useState<StaffRow[]>(() =>
    revision.staffDirectory.length
      ? revision.staffDirectory.map(s => {
          const { roleCategory, roleCustom, notificationScope, isPrimary } = decodeStaffRole(s.role ?? "");
          return { id: s.id, name: s.name, roleCategory, roleCustom, email: s.email ?? "", phone: s.phone ?? "", notificationScope, isPrimary };
        })
      : []
  );

  const [sources, setSources] = useState<KnowledgeRow[]>(() =>
    revision.knowledgeSources.length
      ? revision.knowledgeSources.map(s => {
          const rawType = s.type ?? "";
          const matched = (SOURCE_TYPE_OPTIONS as readonly string[]).find(o => o.toLowerCase() === rawType.toLowerCase());
          return { id: s.id, name: s.name, sourceType: matched ?? (rawType ? "Other" : ""), url: s.url ?? "" };
        })
      : []
  );

  const [address, setAddress] = useState(() => {
    const raw = revision.businessIdentity.address ?? "";
    const parts = raw.split(",").map((s: string) => s.trim());
    if (parts.length >= 3) {
      const lastPart = parts[parts.length - 1].trim().split(/\s+/);
      return {
        street: parts.slice(0, parts.length - 2).join(", "),
        city: parts[parts.length - 2] ?? "",
        state: lastPart.length > 1 ? lastPart.slice(0, -1).join(" ") : (lastPart[0] ?? ""),
        zip: lastPart.length > 1 ? lastPart[lastPart.length - 1] : "",
      };
    }
    return { street: raw, city: "", state: "", zip: "" };
  });

  const combinedAddress = [
    address.street,
    address.city,
    [address.state, address.zip].filter(Boolean).join(" "),
  ].filter(Boolean).join(", ");

  const [showServicePicker, setShowServicePicker] = useState(false);

  // ─── Primary goal ────────────────────────────────────────────────────────────

  const [primaryGoalCategory, setPrimaryGoalCategory] = useState<string>(() => {
    const firstLine = revision.primaryGoal.split("\n")[0].trim();
    return (primaryGoalOptions as readonly string[]).includes(firstLine) ? firstLine : "Mixed / custom";
  });
  const [primaryGoalNotes, setPrimaryGoalNotes] = useState<string>(() => {
    const [first, ...rest] = revision.primaryGoal.split("\n");
    if ((primaryGoalOptions as readonly string[]).includes(first.trim())) return rest.join("\n").trim();
    return revision.primaryGoal;
  });

  // ─── After-hours + Section E state ──────────────────────────────────────────

  const [afterHoursInstructions, setAfterHoursInstructions] = useState<string>(() => {
    const rule = revision.communicationRules.find(r => r.startsWith("After hours: "));
    return rule ? rule.slice("After hours: ".length) : "";
  });

  const [commChecked, setCommChecked] = useState<Set<string>>(() => {
    const set = new Set<string>();
    for (const r of revision.communicationRules) {
      if ((COMM_RULE_OPTIONS as readonly string[]).includes(r)) set.add(r);
    }
    return set;
  });
  const [requestTypes, setRequestTypes] = useState<Set<string>>(() => {
    const set = new Set<string>();
    const stored = revision.communicationRules.find(r => r.startsWith(REQUEST_TYPES_PREFIX));
    const values = stored
      ? stored.slice(REQUEST_TYPES_PREFIX.length).split(",").map(s => s.trim()).filter(Boolean)
      : [];
    for (const requestType of values) {
      if ((REQUEST_TYPE_OPTIONS as readonly string[]).includes(requestType)) set.add(requestType);
    }
    return set;
  });
  const [commNotes, setCommNotes] = useState<string>(() =>
    revision.communicationRules
      .filter(r => !r.startsWith("After hours: ") && !r.startsWith(REQUEST_TYPES_PREFIX) && !(COMM_RULE_OPTIONS as readonly string[]).includes(r))
      .join("\n")
  );

  const [escalChecked, setEscalChecked] = useState<Set<string>>(() => {
    const set = new Set<string>();
    for (const r of revision.escalationRules) {
      if ((ESCAL_RULE_OPTIONS as readonly string[]).includes(r)) set.add(r);
    }
    return set;
  });
  const [escalNotes, setEscalNotes] = useState<string>(() =>
    revision.escalationRules.filter(r => !(ESCAL_RULE_OPTIONS as readonly string[]).includes(r)).join("\n")
  );

  // ─── Computed serialized values ──────────────────────────────────────────────

  const serializedPrimaryGoal = primaryGoalCategory === "Mixed / custom"
    ? primaryGoalNotes
    : [primaryGoalCategory, primaryGoalNotes].filter(Boolean).join("\n");

  const serializedCommRules = [
    requestTypes.size > 0 ? `${REQUEST_TYPES_PREFIX}${Array.from(requestTypes).join(", ")}` : "",
    afterHoursInstructions.trim() ? `After hours: ${afterHoursInstructions.trim()}` : "",
    ...COMM_RULE_OPTIONS.filter(o => commChecked.has(o)),
    ...commNotes.split("\n").map(s => s.trim()).filter(Boolean),
  ].filter(Boolean).join("\n");

  const serializedEscalRules = [
    ...ESCAL_RULE_OPTIONS.filter(o => escalChecked.has(o)),
    ...escalNotes.split("\n").map(s => s.trim()).filter(Boolean),
  ].filter(Boolean).join("\n");

  const hoursOut    = toRowsWith(hours, buildHour);
  const servicesOut = toRowsWith(services, buildService);
  const areasOut    = toRowsWith(areas, buildArea);
  const faqsOut     = toRowsWith(faqs, buildFaq);
  const policiesOut = toRowsWith(policies, buildPolicy);
  const staffOut    = toRowsWith(staff, buildStaffMember);
  const sourcesOut  = toRowsWith(sources, buildSource);

  // ─── Action bar ──────────────────────────────────────────────────────────────

  function ActionBar() {
    return (
      <div className="flex flex-wrap gap-3 rounded-xl border border-[#b58d45]/25 bg-[#f8f2e8] p-4 shadow-sm">
        <Button type="submit" name="intent" value="save" variant="outline" disabled={pending}>
          <Save className="h-4 w-4" />
          Save draft
        </Button>
        <Button type="submit" name="intent" value="submit" disabled={pending}>
          <Send className="h-4 w-4" />
          Submit profile update
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-10">
      <input type="hidden" name="revision_id" value={revision.id} />

      {/* Hidden serialized fields */}
      <HF name="address"             value={combinedAddress} />
      <HF name="hours"               value={hoursOut.text} />
      <HF name="hours_ids"           value={hoursOut.ids} />
      <HF name="services"            value={servicesOut.text} />
      <HF name="services_ids"        value={servicesOut.ids} />
      <HF name="service_areas"       value={areasOut.text} />
      <HF name="service_areas_ids"   value={areasOut.ids} />
      <HF name="faqs"                value={faqsOut.text} />
      <HF name="faqs_ids"            value={faqsOut.ids} />
      <HF name="policies"            value={policiesOut.text} />
      <HF name="policies_ids"        value={policiesOut.ids} />
      <HF name="staff_directory"     value={staffOut.text} />
      <HF name="staff_directory_ids" value={staffOut.ids} />
      <HF name="knowledge_sources"   value={sourcesOut.text} />
      <HF name="knowledge_sources_ids" value={sourcesOut.ids} />
      <HF name="primary_goal"        value={serializedPrimaryGoal} />
      <HF name="communication_rules" value={serializedCommRules} />
      <HF name="escalation_rules"    value={serializedEscalRules} />
      {!includesPro && (
        <>
          <HF name="lead_qualification_rules" value={revision.leadQualificationRules.join("\n")} />
          <HF name="workflow_rules" value={revision.workflowRules.join("\n")} />
          <HF name="scheduling_rules" value={revision.schedulingRules.join("\n")} />
          <HF name="crm_rules" value={revision.crmRules.join("\n")} />
        </>
      )}
      {includesPro && !includesProPlus && (
        <>
          <HF name="workflow_rules" value={revision.workflowRules.join("\n")} />
          <HF name="scheduling_rules" value={revision.schedulingRules.join("\n")} />
          <HF name="crm_rules" value={revision.crmRules.join("\n")} />
          {!advancedOpen && <HF name="lead_qualification_rules" value={revision.leadQualificationRules.join("\n")} />}
        </>
      )}
      {includesProPlus && !advancedOpen && (
        <>
          <HF name="lead_qualification_rules" value={revision.leadQualificationRules.join("\n")} />
          <HF name="workflow_rules" value={revision.workflowRules.join("\n")} />
          <HF name="scheduling_rules" value={revision.schedulingRules.join("\n")} />
          <HF name="crm_rules" value={revision.crmRules.join("\n")} />
        </>
      )}

      <SetupBriefIntro planCode={planCode} includesPro={includesPro} includesProPlus={includesProPlus} />
      <ActionBar />

      {/* ─── A: Business Basics ───────────────────────────────────────── */}
      <ProfileSection letter="A" label="Business Basics" description="The core facts our team needs before configuring your customer request handling." required>
        <Card className="lg:col-span-2">
          <CardContent className="pt-6 grid gap-4 md:grid-cols-2">
            <Field label="Business name" name="business_name" defaultValue={revision.businessIdentity.businessName} placeholder="e.g., Sunrise Plumbing & Heating" required />
            <Field label="Business phone number" name="phone" defaultValue={revision.businessIdentity.phone} placeholder="(555) 400-1234" />
            <Field label="Website or Google Business Profile URL" name="website_url" defaultValue={revision.businessIdentity.websiteUrl} placeholder="https://yourbusiness.com" />
            <Field label="Legal business name (if different)" name="legal_name" defaultValue={revision.businessIdentity.legalName} placeholder="Leave blank if same as above" />
            {/* Structured address — combined via hidden HF name="address" */}
            <label className="space-y-1.5 text-sm font-medium md:col-span-2">
              <span>Business address</span>
              <Input
                value={address.street}
                onChange={e => setAddress(prev => ({ ...prev, street: e.target.value }))}
                placeholder="Street address"
                autoComplete="address-line1"
                className="font-normal"
              />
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              <span>City</span>
              <Input
                value={address.city}
                onChange={e => setAddress(prev => ({ ...prev, city: e.target.value }))}
                placeholder="City"
                autoComplete="address-level2"
                className="font-normal"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1.5 text-sm font-medium">
                <span>State</span>
                <select
                  value={address.state}
                  onChange={e => setAddress(prev => ({ ...prev, state: e.target.value }))}
                  className={SELECT}
                  autoComplete="address-level1"
                >
                  <option value="">State</option>
                  {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                <span>ZIP code</span>
                <Input
                  value={address.zip}
                  onChange={e => setAddress(prev => ({ ...prev, zip: e.target.value }))}
                  placeholder="12345"
                  autoComplete="postal-code"
                  maxLength={10}
                  className="font-normal"
                />
              </label>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">What business problem should this setup solve first? <RequiredMark /></CardTitle>
            <CardDescription>This helps our team prioritize the first version of your customer handling setup.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="space-y-1.5 text-sm font-medium">
              <span>Primary goal</span>
              <select value={primaryGoalCategory} onChange={e => setPrimaryGoalCategory(e.target.value)} className={SELECT}>
                {primaryGoalOptions.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              <span>{primaryGoalCategory === "Mixed / custom" ? "Describe your goal" : "Additional details"}{" "}<span className="font-normal text-slate-400">(optional)</span></span>
              <textarea
                value={primaryGoalNotes}
                onChange={e => setPrimaryGoalNotes(e.target.value)}
                placeholder={primaryGoalCategory === "Mixed / custom"
                  ? (!includesPro
                    ? "e.g., Capture callback details after missed calls and alert our team when a request is urgent."
                    : "e.g., Handle approved questions, capture service needs, and route urgent callers to our team.")
                  : "e.g., Specifically for missed calls outside business hours. Alert our team right away for urgent requests."}
                rows={2}
                className={TEXTAREA}
                required={primaryGoalCategory === "Mixed / custom"}
              />
            </label>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              {!includesPro ? "Opening tone notes (optional)" : <>How should callers be greeted? <RequiredMark /></>}
            </CardTitle>
            <CardDescription>
              {!includesPro
                ? "Standard uses a safety-normalized missed-call opening. Add brand-tone notes here for review; this text is not used verbatim at runtime."
                : "This reviewed greeting sets the opening tone for the live AI Receptionist."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <textarea
              name="greeting"
              defaultValue={revision.greeting}
              placeholder={!includesPro
                ? "e.g., Thanks for calling Sunrise Plumbing. I can take a few details so the team can call you back."
                : "e.g., Thanks for calling Sunrise Plumbing. I can help with approved questions and your service request."}
              rows={2}
              className={TEXTAREA}
              required={includesPro}
            />
          </CardContent>
        </Card>
      </ProfileSection>

      {/* ─── B: Hours & Availability ──────────────────────────────────── */}
      <ProfileSection letter="B" label="Hours & Availability" description="When are you open, and what should happen when customers reach out after hours?" required>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Business hours</CardTitle>
            <CardDescription>Add each day or range of days and the hours you&apos;re open. These help set customer expectations.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {hours.map((row, i) => (
              <div key={row.id ?? i} className="flex gap-2 items-center">
                <Input value={row.day} onChange={e => setHours(prev => prev.map((h, j) => j === i ? { ...h, day: e.target.value } : h))} placeholder="Day or range (e.g., Monday–Friday)" className="flex-1" />
                <Input value={row.value} onChange={e => setHours(prev => prev.map((h, j) => j === i ? { ...h, value: e.target.value } : h))} placeholder="Hours (e.g., 8:00 AM – 6:00 PM)" className="flex-1" />
                <RemoveBtn onClick={() => setHours(prev => prev.filter((_, j) => j !== i))} />
              </div>
            ))}
            <AddBtn onClick={() => setHours(prev => [...prev, { id: newRowId(), day: "", value: "" }])} label="Add hours" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">After-hours instructions</CardTitle>
            <CardDescription>What should happen when customers contact you outside of business hours? Include what information to collect and how urgency is handled.</CardDescription>
          </CardHeader>
          <CardContent>
            <textarea value={afterHoursInstructions} onChange={e => setAfterHoursInstructions(e.target.value)} placeholder="e.g., Collect the customer's name, phone number, service need, and urgency. For emergencies, notify our team right away. For non-urgent requests, let them know we'll follow up the next business day." rows={3} className={TEXTAREA} />
          </CardContent>
        </Card>
      </ProfileSection>

      {/* ─── C: Services & Coverage ───────────────────────────────────── */}
      <ProfileSection letter="C" label="Services & Coverage" description="What do customers ask you for, and where can your team help?" required>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Services you offer</CardTitle>
            <CardDescription>Add each service with a name, delivery type, and optional description.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {services.map((row, i) => (
              <div key={row.id ?? i} className="space-y-2 rounded-md border bg-slate-50/70 p-3">
                <div className="flex gap-2 items-start">
                  <Input
                    value={row.name}
                    onChange={e => setServices(prev => prev.map((s, j) => j === i ? { ...s, name: e.target.value } : s))}
                    placeholder="Service name"
                    className="flex-1"
                  />
                  <select
                    value={row.deliveryType}
                    onChange={e => setServices(prev => prev.map((s, j) => j === i ? { ...s, deliveryType: e.target.value } : s))}
                    className="h-10 rounded-md border border-input bg-background px-2 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring flex-[0_0_46%]"
                  >
                    <option value="">Delivery type (optional)</option>
                    {SERVICE_DELIVERY_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <RemoveBtn onClick={() => setServices(prev => prev.filter((_, j) => j !== i))} className="mt-2" />
                </div>
                <Input
                  value={row.description}
                  onChange={e => setServices(prev => prev.map((s, j) => j === i ? { ...s, description: e.target.value } : s))}
                  placeholder="Brief description (optional)"
                />
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <AddBtn onClick={() => setServices(prev => [...prev, { id: newRowId(), name: "", deliveryType: "", description: "" }])} label="Add service" />
              <button
                type="button"
                onClick={() => setShowServicePicker(v => !v)}
                className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-[#c7a15d]/30 bg-[#f8f2e8] px-3 py-1.5 text-xs font-medium text-[#9b7435] hover:bg-[#f0e8d6] transition-colors"
              >
                {showServicePicker ? "Hide list" : "Browse common services ↓"}
              </button>
            </div>
            {showServicePicker && (
              <div className="mt-2 space-y-4 rounded-md border border-[#d7cbbb] bg-[#f6f0e6] p-4">
                <p className="text-xs text-[#5d554b]">Click any service to add it. You can edit the name or description after adding.</p>
                {Object.entries(COMMON_SERVICES).map(([category, items]) => {
                  const addedNames = new Set(services.map(s => s.name.toLowerCase()));
                  return (
                    <div key={category}>
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7d7469]">{category}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {items.map(item => {
                          const added = addedNames.has(item.toLowerCase());
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => {
                                if (!added) setServices(prev => [...prev, { id: newRowId(), name: item, deliveryType: "", description: "" }]);
                              }}
                              className={`rounded border px-2.5 py-1 text-xs transition-colors ${
                                added
                                  ? "border-[#c7a15d]/40 bg-[#c7a15d]/15 text-[#9b7435] cursor-default"
                                  : "border-[#d7cbbb] bg-white text-[#100f0d] hover:border-[#c7a15d]/50 hover:bg-[#c7a15d]/10 cursor-pointer"
                              }`}
                            >
                              {added ? `✓ ${item}` : item}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Where do you serve customers?</CardTitle>
            <CardDescription>List cities, neighborhoods, counties, or regions you cover.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {areas.map((row, i) => (
              <div key={row.id ?? i} className="flex gap-2 items-center">
                <Input value={row.name} onChange={e => setAreas(prev => prev.map((a, j) => j === i ? { name: e.target.value } : a))} placeholder="e.g., Downtown Atlanta, Buckhead" className="flex-1" />
                <RemoveBtn onClick={() => setAreas(prev => prev.filter((_, j) => j !== i))} />
              </div>
            ))}
            <AddBtn onClick={() => setAreas(prev => [...prev, { id: newRowId(), name: "" }])} label="Add area" />
          </CardContent>
        </Card>
      </ProfileSection>

      {/* ─── D: Customer Q&A ──────────────────────────────────────────── */}
      {includesPro ? (
      <ProfileSection letter="D" label="Customer Questions & Policies" description="Common answers and business rules customers should know before booking, calling, or waiting for follow-up.">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Common questions & answers</CardTitle>
            <CardDescription>Add the questions customers ask most. These answers help keep customer responses consistent.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {faqs.map((row, i) => (
              <div key={row.id ?? i} className="rounded-md border bg-slate-50/70 p-3 space-y-2">
                <div className="flex gap-2 items-start">
                  <div className="flex-1 space-y-2">
                    <Input value={row.question} onChange={e => setFaqs(prev => prev.map((f, j) => j === i ? { ...f, question: e.target.value } : f))} placeholder="Customer question (e.g., Which services do you offer?)" />
                    <textarea value={row.answer} onChange={e => setFaqs(prev => prev.map((f, j) => j === i ? { ...f, answer: e.target.value } : f))} placeholder="Enter only your business-approved answer. Leave it blank if the team should follow up instead." rows={2} className={TEXTAREA} />
                  </div>
                  <RemoveBtn onClick={() => setFaqs(prev => prev.filter((_, j) => j !== i))} className="mt-1" />
                </div>
              </div>
            ))}
            <AddBtn onClick={() => setFaqs(prev => [...prev, { id: newRowId(), question: "", answer: "" }])} label="Add question & answer" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Business policies</CardTitle>
            <CardDescription>Things customers should know — cancellation policy, payment terms, booking requirements, etc.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {policies.map((row, i) => (
              <div key={row.id ?? i} className="flex gap-2 items-start">
                <div className="flex-[0_0_35%] space-y-1.5">
                  <select
                    value={row.policyType}
                    onChange={e => {
                      const type = e.target.value;
                      setPolicies(prev => prev.map((p, j) => j === i ? {
                        ...p,
                        policyType: type,
                        policyCustom: "",
                      } : p));
                    }}
                    className={SELECT}
                  >
                    {POLICY_TYPE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                  {row.policyType === "Other" && (
                    <Input
                      value={row.policyCustom}
                      onChange={e => setPolicies(prev => prev.map((p, j) => j === i ? { ...p, policyCustom: e.target.value } : p))}
                      placeholder="Policy name"
                    />
                  )}
                </div>
                <Input value={row.description} onChange={e => setPolicies(prev => prev.map((p, j) => j === i ? { ...p, description: e.target.value } : p))} placeholder={POLICY_PROMPTS[row.policyType] ?? "Enter the business-approved policy wording."} className="flex-1" />
                <RemoveBtn onClick={() => setPolicies(prev => prev.filter((_, j) => j !== i))} />
              </div>
            ))}
            <AddBtn onClick={() => setPolicies(prev => [...prev, { id: newRowId(), policyType: "Cancellation", policyCustom: "", description: "" }])} label="Add policy" />
          </CardContent>
        </Card>
      </ProfileSection>
      ) : (
        <LockedPackageSection
          title="Approved Questions & Policies"
          badge="Standard and Pro"
          description="Standard is limited to callback essentials after a missed call. It does not answer detailed questions, quote, diagnose, or schedule; any existing reference content is preserved for review or a future package change."
        />
      )}

      {/* ─── E: Conversation Handling ─────────────────────────────────── */}
      <ProfileSection letter="E" label="Customer Handling" description="Tell us how customer requests should be acknowledged, followed up, and handed to the team.">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">What types of customer requests should be captured?</CardTitle>
            <CardDescription>Choose the request types your team sees most. This gives the setup cleaner structure than a long written paragraph.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {REQUEST_TYPE_OPTIONS.map(option => (
              <CheckboxOption
                key={option}
                label={option}
                checked={requestTypes.has(option)}
                onChange={checked => setRequestTypes(prev => {
                  const next = new Set(prev);
                  if (checked) next.add(option);
                  else next.delete(option);
                  return next;
                })}
              />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">How should customer requests be handled?</CardTitle>
            <CardDescription>Check everything that applies. These shape the tone and follow-up approach.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-0.5">
            {COMM_RULE_OPTIONS.map(option => (
              <CheckboxOption key={option} label={option} checked={commChecked.has(option)} onChange={checked => setCommChecked(prev => { const next = new Set(prev); if (checked) next.add(option); else next.delete(option); return next; })} />
            ))}
            <div className="space-y-1.5 pt-4">
              <p className="text-sm font-medium text-slate-700">Additional instructions <span className="font-normal text-slate-400">(optional)</span></p>
              <textarea value={commNotes} onChange={e => setCommNotes(e.target.value)} placeholder="Any other instructions not covered above, one per line." rows={3} className={TEXTAREA} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">When should your team be alerted?</CardTitle>
            <CardDescription>Check all triggers that apply. These become important handoff rules during setup.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-0.5">
            {ESCAL_RULE_OPTIONS.map(option => (
              <CheckboxOption key={option} label={option} checked={escalChecked.has(option)} onChange={checked => setEscalChecked(prev => { const next = new Set(prev); if (checked) next.add(option); else next.delete(option); return next; })} />
            ))}
            <div className="space-y-1.5 pt-4">
              <p className="text-sm font-medium text-slate-700">Additional instructions <span className="font-normal text-slate-400">(optional)</span></p>
              <textarea value={escalNotes} onChange={e => setEscalNotes(e.target.value)} placeholder="Any other escalation triggers not listed above, one per line." rows={3} className={TEXTAREA} />
            </div>
          </CardContent>
        </Card>
      </ProfileSection>

      {/* ─── F: Your Team ─────────────────────────────────────────────── */}
      <ProfileSection letter="F" label="Team Alerts" description="Who should receive lead alerts, urgent notifications, and customer handoffs?">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Team contacts</CardTitle>
            <CardDescription>Add team members who need to receive notifications. Mark the primary contact so our team knows who to reach first.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {staff.map((row, i) => (
              <div key={row.id ?? i} className="space-y-2 rounded-md border p-3">
                {/* Main fields */}
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                  <Input value={row.name} onChange={e => setStaff(prev => prev.map((s, j) => j === i ? { ...s, name: e.target.value } : s))} placeholder="Name" />
                  <select
                    value={row.roleCategory}
                    onChange={e => setStaff(prev => prev.map((s, j) => j === i ? { ...s, roleCategory: e.target.value, roleCustom: "" } : s))}
                    className={SELECT}
                  >
                    <option value="">Role</option>
                    {STAFF_ROLE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <Input value={row.email} onChange={e => setStaff(prev => prev.map((s, j) => j === i ? { ...s, email: e.target.value } : s))} placeholder="Email address" type="email" />
                  <div className="flex gap-2 items-center">
                    <Input value={row.phone} onChange={e => setStaff(prev => prev.map((s, j) => j === i ? { ...s, phone: e.target.value } : s))} placeholder="Phone (optional)" className="flex-1" />
                    <RemoveBtn onClick={() => setStaff(prev => prev.filter((_, j) => j !== i))} />
                  </div>
                </div>
                {/* Secondary options */}
                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                  {row.roleCategory === "Other" && (
                    <Input
                      value={row.roleCustom}
                      onChange={e => setStaff(prev => prev.map((s, j) => j === i ? { ...s, roleCustom: e.target.value } : s))}
                      placeholder="Custom role"
                      className="h-8 flex-[0_0_160px] text-sm"
                    />
                  )}
                  <select
                    value={row.notificationScope}
                    onChange={e => setStaff(prev => prev.map((s, j) => j === i ? { ...s, notificationScope: e.target.value } : s))}
                    className={SELECT_SM}
                  >
                    {NOTIFICATION_SCOPE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={row.isPrimary}
                      onChange={e => {
                        const checked = e.target.checked;
                        setStaff(prev => prev.map((s, j) => ({ ...s, isPrimary: checked ? j === i : (j === i ? false : s.isPrimary) })));
                      }}
                      className="h-3.5 w-3.5 cursor-pointer accent-[#b58d45]"
                    />
                    <span className="text-xs text-slate-600">Primary contact</span>
                  </label>
                </div>
              </div>
            ))}
            <AddBtn onClick={() => setStaff(prev => [...prev, { id: newRowId(), name: "", roleCategory: "", roleCustom: "", email: "", phone: "", notificationScope: "All notifications", isPrimary: false }])} label="Add team member" />
          </CardContent>
        </Card>
      </ProfileSection>

      {/* ─── G: Advanced Settings ─────────────────────────────────────── */}
      {includesPro ? (
      <section className="space-y-3">
        <div className="flex items-start justify-between gap-3 rounded-xl border border-[#b58d45]/30 bg-[#f8f2e8] px-4 py-3.5 shadow-[0_1px_2px_rgba(16,15,13,0.06)]">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#b58d45]/40 bg-[#0b0a08] text-xs font-bold text-[#d8b46f]">G</span>
            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="font-serif text-xl font-semibold text-[#100f0d]">{includesProPlus ? "Advanced Operations" : "Qualification & Handoff"}</h2>
                <Badge variant="outline" className="border-[#b58d45]/30 bg-[#f8f2e8] text-xs font-medium text-[#9b7435]">{includesProPlus ? "Pro" : "Standard"}</Badge>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-[#6b6257]">
                {includesProPlus
                  ? "Scoped workflow, scheduling-support, CRM-support, and resource rules for a reviewed operating process."
                  : "Lead qualification, urgency, and handoff preferences for the AI Receptionist."}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => setAdvancedOpen(v => !v)} className="shrink-0 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            {advancedOpen ? <><ChevronUp className="h-3.5 w-3.5" /> Hide</> : <><ChevronDown className="h-3.5 w-3.5" /> Show</>}
          </button>
        </div>

        {advancedOpen && (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold">What makes a lead worth following up?</CardTitle>
                <CardDescription>One qualifier per line. These help identify which contacts are high-priority.</CardDescription>
              </CardHeader>
              <CardContent>
                <textarea name="lead_qualification_rules" defaultValue={revision.leadQualificationRules.join("\n")} placeholder={"Customer mentions a specific service type or urgent need\nCustomer is contacting us for the first time\nCustomer asks for a quote or mentions a job over $500"} rows={4} className={TEXTAREA} />
              </CardContent>
            </Card>
            {includesProPlus && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold">What should happen after a customer reaches out?</CardTitle>
                <CardDescription>One follow-up step per line. These shape what actions get created after each contact.</CardDescription>
              </CardHeader>
              <CardContent>
                <textarea name="workflow_rules" defaultValue={revision.workflowRules.join("\n")} placeholder={"Create a follow-up task for every new lead within 24 hours\nSend a confirmation message after a service request is submitted\nNotify the manager for any after-hours urgent contacts"} rows={4} className={TEXTAREA} />
              </CardContent>
            </Card>
            )}
            {includesProPlus && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold">Scheduling & booking preferences</CardTitle>
                <CardDescription>One preference per line about how appointment or service requests should be managed.</CardDescription>
              </CardHeader>
              <CardContent>
                <textarea name="scheduling_rules" defaultValue={revision.schedulingRules.join("\n")} placeholder={"Always confirm the service address before booking\nDo not confirm appointment times — offer a callback window instead\nFor new customers, collect name, phone, and service type first"} rows={4} className={TEXTAREA} />
              </CardContent>
            </Card>
            )}
            {includesProPlus && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold">How should leads be tracked?</CardTitle>
                <CardDescription>One rule per line for how new contacts should be logged and categorized.</CardDescription>
              </CardHeader>
              <CardContent>
                <textarea name="crm_rules" defaultValue={revision.crmRules.join("\n")} placeholder={"Create a new lead record for every first-time customer contact\nTag quote requests as high priority\nRecord the service type and source for every new lead"} rows={4} className={TEXTAREA} />
              </CardContent>
            </Card>
            )}
            {includesProPlus && (
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-sm font-semibold">Helpful business links or documents</CardTitle>
                <CardDescription>Add your website, Google Business Profile, service menu, or any resource our team should review during setup.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {sources.map((row, i) => (
                  <div key={row.id ?? i} className="flex gap-2 items-center">
                    <Input value={row.name} onChange={e => setSources(prev => prev.map((s, j) => j === i ? { ...s, name: e.target.value } : s))} placeholder="Label (e.g., Our website)" className="flex-[0_0_28%]" />
                    <select
                      value={row.sourceType}
                      onChange={e => setSources(prev => prev.map((s, j) => j === i ? { ...s, sourceType: e.target.value } : s))}
                      className="h-10 rounded-md border border-input bg-background px-2 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring flex-[0_0_22%]"
                    >
                      <option value="">Type</option>
                      {SOURCE_TYPE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                    <Input value={row.url} onChange={e => setSources(prev => prev.map((s, j) => j === i ? { ...s, url: e.target.value } : s))} placeholder="URL or link" className="flex-1" />
                    <RemoveBtn onClick={() => setSources(prev => prev.filter((_, j) => j !== i))} />
                  </div>
                ))}
                <AddBtn onClick={() => setSources(prev => [...prev, { id: newRowId(), name: "", sourceType: "", url: "" }])} label="Add resource" />
              </CardContent>
            </Card>
            )}
          </div>
        )}
      </section>
      ) : (
        <LockedPackageSection
          title="Qualification & Handoff"
          badge="Standard and Pro"
          description="Standard collects callback essentials and basic urgency only. Deeper qualification and handoff preferences begin with Standard; scheduling, CRM, and workflow support are part of Pro."
        />
      )}
      {includesPro && !includesProPlus && (
        <LockedPackageSection
          title="Advanced Operations"
          badge="Pro"
          description="CRM-style tracking rules, business-resource review, and advanced workflow setup are only collected for Pro customers."
        />
      )}

      {/* ─── Notes & submit ───────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Notes for our team (optional)</CardTitle>
          <CardDescription>Briefly describe what changed in this update so our review team knows what to look for.</CardDescription>
        </CardHeader>
        <CardContent>
          <textarea name="change_summary" defaultValue={revision.changeSummary} rows={2} placeholder="e.g., Updated hours for the summer schedule and added two new services." className={TEXTAREA} />
        </CardContent>
      </Card>

      {state.message && (
        <p className={`rounded-md border p-3 text-sm ${state.error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
          {state.message}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3 border-t pt-6">
        <Button type="submit" name="intent" value="save" variant="outline" disabled={pending}>
          <Save className="h-4 w-4" />
          Save draft
        </Button>
        <Button type="submit" name="intent" value="submit" disabled={pending}>
          <Send className="h-4 w-4" />
          Submit profile update
        </Button>
      </div>
    </form>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SetupBriefIntro({
  planCode,
  includesPro,
  includesProPlus
}: {
  planCode?: string | null;
  includesPro: boolean;
  includesProPlus: boolean;
}) {
  const packageLabel = packageNameFromPlanCode(planCode, "Standard");
  const sections = setupBriefSections(includesPro, includesProPlus);
  return (
    <div className="relative overflow-hidden rounded-xl border border-[#c7a15d]/25 bg-[#050505] text-[#f4efe7] shadow-[0_26px_90px_rgba(16,15,13,0.2)]">
      <div className="pointer-events-none absolute inset-0 opacity-35 [background-image:linear-gradient(rgba(216,180,111,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(216,180,111,0.09)_1px,transparent_1px)] [background-size:28px_28px]" aria-hidden />
      <div className="relative grid gap-0 lg:grid-cols-[0.78fr_1.22fr]">
        <div className="border-b border-white/10 p-6 lg:border-b-0 lg:border-r">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#c7a15d]">{packageLabel} AI profile</p>
          <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight">Train the business context in stages.</h2>
          <p className="mt-4 text-sm leading-6 text-[#cfc6b8]">
            Add the details in guided panels. Standard can launch from essentials, and every extra signal improves replies, routing, and lead context.
          </p>
        </div>
        <div className="grid gap-px bg-white/10 sm:grid-cols-2">
          {sections.map(([title, description], index) => (
            <div key={title} className="bg-white/[0.035] p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-[11px] text-[#d8b46f]">{String(index + 1).padStart(2, "0")}</p>
                <span className="h-1.5 w-1.5 rounded-full bg-[#d8b46f]/70" aria-hidden />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-white">{title}</h3>
              <p className="mt-1.5 text-xs leading-5 text-[#9f968a]">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProfileSection({ letter, label, description, required = false, children }: { letter: string; label: string; description: string; required?: boolean; children: React.ReactNode }) {
  return (
    <details className="group overflow-hidden rounded-xl border border-[#c7a15d]/25 bg-[#0b0a08] text-[#f4efe7] shadow-[0_18px_60px_rgba(16,15,13,0.12)]" open={letter === "A" ? true : undefined}>
      <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-4">
        <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#d8b46f]/50 bg-[#d8b46f]/12 font-mono text-xs font-bold text-[#d8b46f]">{letter}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="font-serif text-xl font-semibold text-white">{label}</h2>
            {required && <span className="text-[10px] font-semibold uppercase tracking-widest text-[#d8b46f]">Core signal</span>}
          </div>
          <p className="mt-1 text-sm leading-relaxed text-[#9f968a]">{description}</p>
        </div>
        <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-[#7d7469] transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="grid gap-4 border-t border-white/10 bg-[#f8f2e8] p-4 text-[#100f0d] lg:grid-cols-2">
        {children}
      </div>
    </details>
  );
}

function LockedPackageSection({ title, badge, description }: { title: string; badge: string; description: string }) {
  return (
    <section className="rounded-xl border border-dashed border-[#b58d45]/35 bg-[#f8f2e8]/70 px-4 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-serif text-xl font-semibold text-[#100f0d]">{title}</h2>
            <Badge variant="outline" className="border-[#b58d45]/30 bg-[#f8f2e8] text-xs font-medium text-[#9b7435]">
              {badge}
            </Badge>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[#6b6257]">{description}</p>
        </div>
        <p className="shrink-0 text-xs font-semibold uppercase tracking-[0.16em] text-[#9b7435]">Not needed for this package</p>
      </div>
    </section>
  );
}

function Field({ label, name, defaultValue, placeholder, required = false }: { label: string; name: string; defaultValue?: string; placeholder?: string; required?: boolean }) {
  return (
    <label className="space-y-1.5 text-sm font-medium">
      <span>{label}{required && <RequiredMark />}</span>
      <Input name={name} defaultValue={defaultValue ?? ""} placeholder={placeholder} required={required} className="font-normal" />
    </label>
  );
}

function RequiredMark() {
  return <span className="text-red-500 ml-0.5" aria-hidden>*</span>;
}

function RemoveBtn({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`shrink-0 text-muted-foreground hover:text-destructive transition-colors ${className}`} aria-label="Remove">
      <X className="h-4 w-4" />
    </button>
  );
}

function AddBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} className="mt-1">
      <Plus className="h-3.5 w-3.5" />
      {label}
    </Button>
  );
}

function CheckboxOption({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-md px-1 py-2 hover:bg-slate-50">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-[#b58d45]" />
      <span className="text-sm leading-snug text-slate-700">{label}</span>
    </label>
  );
}
