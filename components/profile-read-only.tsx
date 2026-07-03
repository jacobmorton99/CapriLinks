import { CheckCircle2, Clock } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProfileRevisionView } from "@/lib/profile";

// Customer-facing label mapping
const SECTION_LABELS: Record<string, string> = {
  "Hours":                   "Business Hours",
  "Services":                "Services You Offer",
  "Service Areas":           "Where You Serve Customers",
  "FAQs":                    "Customer Questions & Answers",
  "Policies":                "Business Policies",
  "Team Contacts":           "Team Alerts",
  "Conversation Handling":   "Customer Handling",
  "When Team Steps In":      "When Your Team Should Be Alerted",
  "Lead Priority":           "What Makes a Lead Important",
  "After a Contact":         "What Happens After a Contact",
  "Scheduling":              "Scheduling Preferences",
  "Lead Tracking":           "How Leads Are Tracked",
  "Business Resources":      "Business Links & Resources"
};

export function ProfileReadOnly({ revision }: { revision: ProfileRevisionView }) {
  const sections: [string, string[]][] = [
    ["Hours",                 revision.hours.map(h => `${h.day}: ${h.value}`)],
    ["Services",              revision.services.map(s => [s.name, s.description].filter(Boolean).join(" - "))],
    ["Service Areas",         revision.serviceAreas.map(a => a.name)],
    ["FAQs",                  revision.faqs.map(f => `Q: ${f.question} - A: ${f.answer}`)],
    ["Policies",              revision.policies.map(p => [p.name, p.description].filter(Boolean).join(" - "))],
    ["Team Contacts",         revision.staffDirectory.map(s => [s.name, s.role, s.email, s.phone].filter(Boolean).join(" - "))],
    ["Conversation Handling", revision.communicationRules],
    ["When Team Steps In",    revision.escalationRules],
    ["Lead Priority",         revision.leadQualificationRules],
    ["After a Contact",       revision.workflowRules],
    ["Scheduling",            revision.schedulingRules],
    ["Lead Tracking",         revision.crmRules],
    ["Business Resources",    revision.knowledgeSources.map(s => [s.name, s.type, s.url].filter(Boolean).join(" - "))]
  ];

  // Only show sections that have data (less intimidating for sparse profiles)
  const filledSections = sections.filter(([, items]) => items.length > 0);

  return (
    <div className="space-y-6">
      {/* Business AI Profile summary card */}
      <Card>
        <CardHeader>
          <CardTitle>{revision.businessIdentity.businessName || "Your Business"}</CardTitle>
          <CardDescription className="leading-relaxed">
            {revision.primaryGoal || "No primary goal provided yet."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {revision.greeting && (
            <p className="rounded-md bg-slate-50 border px-3 py-2 italic text-slate-600">
              &ldquo;{revision.greeting}&rdquo;
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {revision.businessIdentity.phone && (
              <InfoRow label="Phone" value={revision.businessIdentity.phone} />
            )}
            {revision.businessIdentity.websiteUrl && (
              <InfoRow label="Website" value={revision.businessIdentity.websiteUrl} />
            )}
            {revision.businessIdentity.address && (
              <InfoRow label="Address" value={revision.businessIdentity.address} />
            )}
            {revision.businessIdentity.legalName && (
              <InfoRow label="Legal name" value={revision.businessIdentity.legalName} />
            )}
          </div>
        </CardContent>
      </Card>

      {filledSections.length === 0 && (
        <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          No Business AI Profile details added yet.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {filledSections.map(([key, items]) => (
          <Card key={key}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">{SECTION_LABELS[key] ?? key}</CardTitle>
              <CardDescription>{items.length} {items.length === 1 ? "item" : "items"}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {items.map((item, i) => (
                <div key={i} className="flex gap-2 rounded-md border p-2.5 text-sm">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden />
                  <span className="text-slate-700">{item}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Show empty sections as pending */}
      {sections.filter(([, items]) => items.length === 0).length > 0 && (
        <div className="rounded-md border border-dashed p-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Not yet filled in</p>
          <div className="flex flex-wrap gap-2">
            {sections
              .filter(([, items]) => items.length === 0)
              .map(([key]) => (
                <span key={key} className="flex items-center gap-1 rounded-full border bg-slate-50 px-2.5 py-0.5 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" aria-hidden />
                  {SECTION_LABELS[key] ?? key}
                </span>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <p className="text-sm">
      <span className="font-medium text-slate-500">{label}: </span>
      <span className="text-slate-800">{value}</span>
    </p>
  );
}
