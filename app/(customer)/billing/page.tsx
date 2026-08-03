import { AlertCircle, CheckCircle2, Clock3, CreditCard, FileText, Package } from "lucide-react";

import { beginCheckoutAction, resumeCheckoutAction } from "@/app/actions/checkout";
import { PortalPageHeader } from "@/components/portal-page-header";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getBillingPlans, getOrgInvoices, getOrgSubscriptions } from "@/lib/billing";
import { isStripeCheckoutCatalogConfigured } from "@/lib/billing/stripe-checkout";
import { ORDER_USAGE_DISCLOSURES, PER_LOCATION_RULE } from "@/lib/customer-journey";
import { formatPortalDate } from "@/lib/portal/format";
import { packageNameFromPlanCode } from "@/lib/package-identity";
import { getCurrentWorkspace } from "@/lib/workspace";

// Legacy manual action remains available as selectPlanAction in app/actions/billing.ts;
// this page uses beginCheckoutAction so real providers can redirect to checkout.

function formatCents(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

function titleCase(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function subscriptionNextStep(status: string): string {
  switch (status) {
    case "pending_payment":     return "Awaiting payment confirmation from the billing team.";
    case "pending_activation":  return "Payment confirmed. Awaiting activation approval.";
    case "active":              return "Active and in good standing.";
    case "past_due":            return "Payment overdue. Service continues during the grace period.";
    case "suspended":           return "Service suspended. Contact support to reactivate.";
    case "cancelled":           return "Subscription cancelled.";
    case "trialing":            return "Currently on a trial period.";
    default:                    return titleCase(status);
  }
}

function subscriptionStatusIcon(status: string) {
  if (["active", "trialing"].includes(status))   return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
  if (["past_due", "suspended"].includes(status)) return <AlertCircle className="h-4 w-4 text-amber-600" />;
  return <Clock3 className="h-4 w-4 text-slate-400" />;
}

const PACKAGE_LABELS: Record<string, string> = {
  standard: "Standard",
  pro: "Pro"
};

function normalizePackage(value: string | undefined) {
  return value && ["standard", "pro"].includes(value) ? value : null;
}

// Price-lineage mapping (docs/caprilinks-phase0-reconciliation-2026-07.md §2,
// §9b item 3): new Standard is the repositioned ai_front_desk tier; new Pro is
// the repositioned ai_business_operations tier. Used only to highlight which
// plan card matches a `?plan=` query-param preselection from an upstream
// package-selection page — not a real access-control boundary.
const PACKAGE_TO_BILLING_PACKAGE: Record<string, string> = {
  standard: "ai_front_desk",
  pro: "ai_business_operations"
};

function planMatchesSelected(plan: { package: string; name: string }, selectedPackage: string | null) {
  if (!selectedPackage) return false;
  return plan.package === PACKAGE_TO_BILLING_PACKAGE[selectedPackage];
}

export default async function BillingPage({
  searchParams
}: {
  searchParams: Promise<{ plan?: string; setup?: string; payment?: string }>;
}) {
  const { plan, setup, payment } = await searchParams;
  const selectedPackage = normalizePackage(plan);
  const selectedLabel = selectedPackage ? PACKAGE_LABELS[selectedPackage] : null;
  const { current } = await getCurrentWorkspace();
  const [subscriptions, invoices, plans] = await Promise.all([
    getOrgSubscriptions(current.organizationId),
    getOrgInvoices(current.organizationId),
    getBillingPlans()
  ]);

  const billedSubs  = subscriptions.filter(
    (s) => s.billingPlanId !== null
      && (s.scope === "organization" || s.locationId === current.locationId)
  );
  const activeSubs  = billedSubs.filter((s) => ["active", "past_due", "pending_payment", "pending_activation"].includes(s.status));
  const manualMode  = !isStripeCheckoutCatalogConfigured();

  const locationPlans = plans.filter((p) => p.scope === "location");
  const orgPlans      = plans.filter((p) => p.scope === "organization");
  const showSelector  = activeSubs.length === 0 && plans.length > 0;

  return (
    <>
      <PortalPageHeader
        title={selectedLabel && setup === "ready" ? `${selectedLabel} Payment` : "Billing"}
        description={selectedLabel && setup === "ready"
          ? `Your confirmed order starts the ${selectedLabel} activation process. Phone routing and required evidence are reviewed before go-live.`
          : "Subscription status, billing history, and package management."}
      />

      <div className="page-shell-body">
        {(payment === "cancelled" || payment === "retry") && (
          <Card className="border-amber-200 bg-amber-50">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <CardTitle className="text-sm font-medium text-amber-800">
                  {payment === "cancelled" ? "Checkout was not completed" : "Checkout needs another attempt"}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-amber-700">
                No payment has been confirmed. Your pending package remains available below so you can safely resume checkout.
              </p>
            </CardContent>
          </Card>
        )}

        {selectedLabel && setup === "ready" && (
          <Card className="overflow-hidden border-[#c7a15d]/30 bg-[#0b0a08] text-[#f4efe7]">
            <CardContent className="grid gap-5 p-6 lg:grid-cols-[1fr_0.75fr] lg:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#c7a15d]">Stage 3 of 7 · Account, Location &amp; Payment</p>
                <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight">Confirm the {selectedLabel} order for this location.</h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-[#cfc6b8]">
                  Review the recurring price, activation fee, included usage,
                  overage rules, and billing terms. Payment starts managed setup;
                  it does not make a Worker live.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.045] p-4">
                <p className="text-sm font-semibold text-white">After payment</p>
                <div className="mt-3 space-y-2 text-sm text-[#b8afa2]">
                  <p className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#d8b46f]" aria-hidden />Complete the full Business Setup Brief</p>
                  <p className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#d8b46f]" aria-hidden />Review and test the configured Workers</p>
                  <p className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#d8b46f]" aria-hidden />Approve the verified setup before go-live</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {manualMode && (
          <Card className="border-amber-200 bg-amber-50">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <CardTitle className="text-sm font-medium text-amber-800">Billing managed manually</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-amber-700">
                Hosted checkout is not fully configured for the active package catalog. Pending payments are handled directly by the platform team; contact your account manager for payment questions or updates.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Current subscriptions */}
        {billedSubs.length > 0 && (
          <section>
            <div className="mb-4 flex items-center gap-3">
              <span className="block h-4 w-0.5 rounded-full bg-[#b58d45]" aria-hidden />
              <div>
                <h2 className="text-base font-semibold text-slate-900">Current Subscriptions</h2>
                <p className="text-sm text-slate-500">Packages that apply to this location, plus any explicit organization-scoped package.</p>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {billedSubs.map((sub) => {
                const isActive = ["active", "trialing"].includes(sub.status);
                const isPastDue = sub.status === "past_due";
                return (
                  <Card
                    key={sub.id}
                    className={`relative overflow-hidden ${isActive ? "border-emerald-200 shadow-[0_2px_8px_rgba(16,185,129,0.12),0_1px_3px_rgba(15,23,42,0.05)]" : ""}`}
                  >
                    {isActive && (
                      <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald-400 via-emerald-500 to-emerald-400" aria-hidden />
                    )}
                    {isPastDue && (
                      <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400" aria-hidden />
                    )}
                    <CardHeader>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Package className="h-4 w-4 text-primary" aria-hidden />
                          <CardTitle className="text-base">{packageNameFromPlanCode(sub.planCode, "Package")}</CardTitle>
                        </div>
                        <StatusBadge value={titleCase(sub.status)} />
                      </div>
                      <CardDescription>
                        {sub.plan ? (
                          <>
                            {formatCents(sub.plan.recurringPriceCents)} / {sub.plan.billingInterval}
                            {" - "}
                            {titleCase(sub.scope)} subscription
                          </>
                        ) : titleCase(sub.scope)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        {subscriptionStatusIcon(sub.status)}
                        <span>{subscriptionNextStep(sub.status)}</span>
                      </div>
                      {(sub.currentPeriodStart || sub.currentPeriodEnd) && (
                        <div className="grid grid-cols-2 gap-4 rounded-md bg-muted/40 p-3 text-xs">
                          <div>
                            <p className="font-medium text-muted-foreground">Period start</p>
                            <p className="mt-1">{formatPortalDate(sub.currentPeriodStart)}</p>
                          </div>
                          <div>
                            <p className="font-medium text-muted-foreground">Period end</p>
                            <p className="mt-1">{formatPortalDate(sub.currentPeriodEnd)}</p>
                          </div>
                        </div>
                      )}
                      {sub.activatedAt && (
                        <p className="text-xs text-muted-foreground">
                          Activated {formatPortalDate(sub.activatedAt)}
                        </p>
                      )}
                      {sub.gracePeriodEndsAt && sub.status === "past_due" && (
                        <p className="text-xs font-medium text-amber-600">
                          Grace period ends {formatPortalDate(sub.gracePeriodEndsAt)}
                        </p>
                      )}
                      {sub.status === "pending_payment" && !manualMode && (
                        <form action={resumeCheckoutAction}>
                          <input type="hidden" name="subscriptionId" value={sub.id} />
                          <Button type="submit" size="sm" className="w-full">
                            Resume secure checkout
                          </Button>
                        </form>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {/* Legacy trialing subscription */}
        {subscriptions.some((s) => s.status === "trialing" && !s.billingPlanId) && billedSubs.length === 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-[#c7a15d]" />
                <CardTitle className="text-base">Trial Active</CardTitle>
              </div>
              <CardDescription>
                Your account is on a trial period. Select a package below to upgrade to a full subscription.
              </CardDescription>
            </CardHeader>
          </Card>
        )}

        {/* No subscriptions and no plans */}
        {activeSubs.length === 0 && plans.length === 0 && !subscriptions.some((s) => s.status === "trialing" && !s.billingPlanId) && (
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-6 py-8 shadow-[0_2px_12px_rgba(15,23,42,0.16)]">
            <div className="relative z-10">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/10">
                <CreditCard className="h-5 w-5 text-slate-300" aria-hidden />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-white">No active subscription</h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-400">
                Packages are not yet available for this account. Contact the platform team to get started.
              </p>
            </div>
            <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-[#c7a15d]/[0.08]" aria-hidden />
          </div>
        )}

        {/* Plan selector */}
        {showSelector && (
          <section>
            <div className="mb-4 flex items-center gap-3">
              <span className="block h-4 w-0.5 rounded-full bg-[#b58d45]" aria-hidden />
              <div>
                <h2 className="text-base font-semibold text-slate-900">Choose a Package</h2>
                <p className="text-sm text-slate-500">
                  Select a package to review the available payment path. Applicable recurring and one-time charges are shown before confirmation.
                </p>
              </div>
            </div>

            {locationPlans.length > 0 && (
              <div className="mb-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Location Packages
                </p>
                <div className="grid gap-4 md:grid-cols-2">
                  {locationPlans.map((plan) => (
                    <Card
                      key={plan.id}
                      className={`relative overflow-hidden ${planMatchesSelected(plan, selectedPackage) ? "border-[#b58d45] shadow-2xl shadow-[#100f0d]/10" : ""}`}
                    >
                      <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-[#b58d45] via-[#d8b46f] to-[#b58d45]" aria-hidden />
                      <CardHeader>
                        <CardTitle className="text-base">{packageNameFromPlanCode(plan.planCode, "Package")}</CardTitle>
                        <CardDescription>
                          {formatCents(plan.recurringPriceCents)} / {plan.billingInterval}
                          {plan.activationFeeCents > 0 && (
                            <> - {formatCents(plan.activationFeeCents)} activation fee</>
                          )}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="mb-4 flex flex-wrap gap-2">
                          <Badge variant="secondary">Location-scoped</Badge>
                          <Badge variant="outline">{titleCase(plan.billingInterval)}</Badge>
                          {planMatchesSelected(plan, selectedPackage) && <Badge variant="warning">Selected setup</Badge>}
                        </div>
                        <p className="mb-4 text-sm leading-6 text-muted-foreground">
                          A confirmed order starts managed activation. Phone routing, capability checks, and required evidence are reviewed separately before go-live.
                        </p>
                        <OrderTermsSummary />
                        <form action={beginCheckoutAction}>
                          <input type="hidden" name="planId"     value={plan.id} />
                          <input type="hidden" name="locationId" value={current.locationId} />
                          <Button type="submit" size="sm" className="mt-4 w-full">
                            Confirm Order &amp; Start Managed Setup
                          </Button>
                        </form>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {orgPlans.length > 0 && (
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Organization Packages
                </p>
                <div className="grid gap-4 md:grid-cols-2">
                  {orgPlans.map((plan) => (
                    <Card
                      key={plan.id}
                      className={`relative overflow-hidden ${planMatchesSelected(plan, selectedPackage) ? "border-[#b58d45] shadow-2xl shadow-[#100f0d]/10" : ""}`}
                    >
                      <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-[#b58d45] via-[#d8b46f] to-[#b58d45]" aria-hidden />
                      <CardHeader>
                        <CardTitle className="text-base">{packageNameFromPlanCode(plan.planCode, "Package")}</CardTitle>
                        <CardDescription>
                          {formatCents(plan.recurringPriceCents)} / {plan.billingInterval}
                          {plan.activationFeeCents > 0 && (
                            <> - {formatCents(plan.activationFeeCents)} activation fee</>
                          )}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="mb-4 flex flex-wrap gap-2">
                          <Badge variant="secondary">Organization-scoped</Badge>
                          <Badge variant="outline">{titleCase(plan.billingInterval)}</Badge>
                          {planMatchesSelected(plan, selectedPackage) && <Badge variant="warning">Selected setup</Badge>}
                        </div>
                        <p className="mb-4 text-sm leading-6 text-muted-foreground">
                          A confirmed order starts managed activation. Scope, location coverage, and required evidence are reviewed separately before go-live.
                        </p>
                        <OrderTermsSummary />
                        <form action={beginCheckoutAction}>
                          <input type="hidden" name="planId" value={plan.id} />
                          <Button type="submit" size="sm" className="mt-4 w-full">
                            Confirm Order &amp; Start Managed Setup
                          </Button>
                        </form>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Invoice history */}
        {invoices.length > 0 && (
          <section>
            <div className="mb-4 flex items-center gap-3">
              <span className="block h-4 w-0.5 rounded-full bg-slate-600" aria-hidden />
              <div>
                <h2 className="text-base font-semibold text-slate-900">Invoice History</h2>
                <p className="text-sm text-slate-500">Billing records for your organization.</p>
              </div>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08),0_1px_3px_rgba(15,23,42,0.05)]">
              <div className="overflow-x-auto">
                <table className="customer-table">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Type</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <FileText className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                            <span className="font-mono text-xs font-medium">{inv.invoiceNumber}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-500">{titleCase(inv.invoiceType)}</td>
                        <td className="px-4 py-3 font-medium">{formatCents(inv.amountCents)}</td>
                        <td className="px-4 py-3">
                          <StatusBadge value={titleCase(inv.status)} />
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {formatPortalDate(inv.paidAt ?? inv.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function OrderTermsSummary() {
  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-600">
      <div>
        <p className="font-semibold text-slate-900">Included usage</p>
        <p>{ORDER_USAGE_DISCLOSURES.includedUsage}</p>
      </div>
      <div>
        <p className="font-semibold text-slate-900">Overage rules</p>
        <p>{ORDER_USAGE_DISCLOSURES.overage}</p>
      </div>
      <div>
        <p className="font-semibold text-slate-900">Billing and location terms</p>
        <p>{ORDER_USAGE_DISCLOSURES.billing}</p>
        <p className="mt-1">{PER_LOCATION_RULE}</p>
      </div>
    </div>
  );
}
