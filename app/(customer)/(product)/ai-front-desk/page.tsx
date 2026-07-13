import { CheckCircle2, Circle, Globe, Headset } from "lucide-react";
import Link from "next/link";

import { RefreshKnowledgeButton } from "@/components/ai-front-desk-knowledge-panel";
import { WebsiteCrawlSubmitForm } from "@/components/ai-front-desk-website-panel";
import { PageHeading } from "@/components/page-heading";
import { PortalForbiddenState } from "@/components/portal/portal-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAiFrontDeskView } from "@/lib/ai-front-desk/queries";
import { getWebsiteCrawlStatus } from "@/lib/ai-front-desk/crawl-queries";
import type { AiFrontDeskReadiness } from "@/lib/ai-front-desk/readiness-policy.mjs";
import type { AiKnowledgeHealth } from "@/lib/ai-front-desk/knowledge-policy.mjs";

const READINESS_LABELS: Record<AiFrontDeskReadiness, string> = {
  not_ready: "Not Ready",
  ready_for_internal_test: "In Testing",
  ready_for_activation_review: "In Review",
  active: "Active"
};

const READINESS_COLORS: Record<AiFrontDeskReadiness, "outline" | "secondary" | "success"> = {
  not_ready: "outline",
  ready_for_internal_test: "secondary",
  ready_for_activation_review: "secondary",
  active: "success"
};

const KNOWLEDGE_HEALTH_LABELS: Record<AiKnowledgeHealth, string> = {
  missing: "Missing",
  incomplete: "Incomplete",
  needs_review: "Needs Review",
  ready: "Ready",
  stale: "Needs Refresh"
};

const KNOWLEDGE_HEALTH_VARIANTS: Record<AiKnowledgeHealth, "outline" | "warning" | "success"> = {
  missing: "outline",
  incomplete: "warning",
  needs_review: "warning",
  stale: "warning",
  ready: "success"
};

function ChecklistRow({ label, complete, detail }: { label: string; complete: boolean; detail: string }) {
  return (
    <div className="flex items-start gap-3 rounded-md border p-3">
      {complete
        ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
        : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

export default async function AiFrontDeskPage() {
  const [view, websiteCrawl] = await Promise.all([
    getAiFrontDeskView(),
    getWebsiteCrawlStatus().catch(() => null)
  ]);

  if (!view.entitled) {
    return (
      <div className="page-shell">
        <PageHeading title="Customer Answering" description="Managed AI Receptionist setup using approved business information." />
        <PortalForbiddenState
          title="Customer answering not included"
          description="Your current plan does not include customer answering support. Contact us to add it to your account."
        />
      </div>
    );
  }

  const serviceProvisioned = Boolean(view.service);
  const serviceActive = view.service?.status === "active";
  const internalTestingInProgress = view.readiness === "ready_for_internal_test" || view.readiness === "ready_for_activation_review";

  return (
    <div className="page-shell">
      <div className="flex items-start justify-between gap-4">
        <PageHeading
          title="Customer Answering"
          description="Managed AI Receptionist setup prepared from your approved Business AI Profile."
        />
        <Badge variant={READINESS_COLORS[view.readiness]}>{READINESS_LABELS[view.readiness]}</Badge>
      </div>

      {internalTestingInProgress && (
        <div className="rounded-md border border-[#b58d45]/40 bg-[#f8f2e8] p-4 text-sm text-[#6b6257]" role="status">
          <p className="font-medium">Our team is internally testing this configuration.</p>
          <p className="mt-1">No live automated answers are sent to your customers until review and activation are complete.</p>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
              <Headset className="h-5 w-5 text-slate-600" aria-hidden />
            </div>
            <div>
              <CardTitle>{serviceActive ? "Customer answering is active" : "Setup in progress"}</CardTitle>
              <CardDescription>
                {serviceActive
                  ? "Customer answering is active. Our team will be in touch about next steps as new capabilities are reviewed."
                  : "Our team sets up and activates customer answering after your package, profile, routing, and verification details are approved."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <ChecklistRow
            label="Customer answering included in plan"
            complete={view.entitled}
            detail="Included in your current subscription."
          />
          <ChecklistRow
            label="Service provisioned"
            complete={serviceProvisioned}
            detail={serviceProvisioned ? `Status: ${view.service?.status}` : "Our team will provision your service after managed activation approval."}
          />
          <ChecklistRow
            label="Business AI Profile approved"
            complete={view.profileApproved}
            detail={
              view.profileApproved
                ? "Your approved Business AI Profile is the basis for customer answering."
                : "Submit your Business AI Profile for review before customer answering can go live."
            }
          />
          {!view.profileApproved && (
            <Button asChild variant="outline" size="sm">
              <Link href="/business-ai-profile">Open Business AI Profile</Link>
            </Button>
          )}
        </CardContent>
      </Card>

      {view.knowledge && (
        <Card>
          <CardHeader>
            <CardTitle>Approved customer information</CardTitle>
            <CardDescription>
              Business information your service can use when responding to customers, drawn from your approved Business AI Profile.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {view.knowledge.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No information loaded yet. Submit and get your Business AI Profile approved, then refresh below.
              </p>
            ) : (
              view.knowledge.items.map((item) => (
                <div key={item.sourceType} className="flex items-center justify-between gap-3 rounded-md border p-3">
                  <div>
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{item.summary ?? "No content yet"}</p>
                  </div>
                  <Badge variant={KNOWLEDGE_HEALTH_VARIANTS[item.health]}>{KNOWLEDGE_HEALTH_LABELS[item.health]}</Badge>
                </div>
              ))
            )}
            <RefreshKnowledgeButton />
          </CardContent>
        </Card>
      )}

      {view.entitled && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
                <Globe className="h-5 w-5 text-slate-600" aria-hidden />
              </div>
              <div>
                <CardTitle>Your Business Website</CardTitle>
                <CardDescription>
                  Add your website so service details can be reviewed before customer answering goes live. Our team reviews
                  all content before activation.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {websiteCrawl ? (
              <div className="space-y-3">
                <div className="rounded-md border p-3">
                  <p className="text-sm font-medium text-muted-foreground">Submitted URL</p>
                  <p className="mt-1 truncate text-sm font-medium">{websiteCrawl.websiteUrl}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-md border p-3 text-center">
                    <p className="text-xs text-muted-foreground">Analysis status</p>
                    <p className="mt-1 text-sm font-medium capitalize">{websiteCrawl.crawlStatus.replace(/_/g, " ")}</p>
                  </div>
                  <div className="rounded-md border p-3 text-center">
                    <p className="text-xs text-muted-foreground">Review status</p>
                    <p className="mt-1 text-sm font-medium capitalize">{websiteCrawl.reviewStatus.replace(/_/g, " ")}</p>
                  </div>
                  <div className="rounded-md border p-3 text-center">
                    <p className="text-xs text-muted-foreground">Pages approved</p>
                    <p className="mt-1 text-lg font-semibold text-emerald-700">{websiteCrawl.approvedPageCount}</p>
                  </div>
                  <div className="rounded-md border p-3 text-center">
                    <p className="text-xs text-muted-foreground">Pending review</p>
                    <p className="mt-1 text-lg font-semibold text-amber-700">{websiteCrawl.pendingReviewCount}</p>
                  </div>
                </div>
                {(websiteCrawl.crawlStatus === "failed" || websiteCrawl.crawlStatus === "rejected") && (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      This submission was {websiteCrawl.crawlStatus}. You can submit a new website URL.
                    </p>
                    <WebsiteCrawlSubmitForm />
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  No website submitted yet. Add your business website URL and our team will review the content before anything goes live.
                </p>
                <WebsiteCrawlSubmitForm />
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
