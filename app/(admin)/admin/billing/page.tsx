import {
  adminConfirmPaymentAction,
  adminApproveActivationAction,
  adminMarkPastDueAction,
  adminReactivateAction
} from "@/app/actions/billing";
import { getAdminBillingEvents, getAdminBillingSubscriptions } from "@/lib/admin/billing-queries";
import { isRealBillingProviderConfigured } from "@/lib/billing";

function titleCase(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatCents(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function StatusChip({ status }: { status: string }) {
  const classes: Record<string, string> = {
    active:              "bg-emerald-50 text-emerald-700",
    pending_activation:  "bg-blue-50 text-blue-700",
    pending_payment:     "bg-amber-50 text-amber-700",
    past_due:            "bg-orange-50 text-orange-700",
    suspended:           "bg-red-50 text-red-700",
    trialing:            "bg-violet-50 text-violet-700",
    cancelled:           "bg-slate-100 text-slate-500",
    expired:             "bg-slate-100 text-slate-500"
  };
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${classes[status] ?? "bg-slate-100 text-slate-600"}`}>
      {titleCase(status)}
    </span>
  );
}

const EVENT_LABELS: Record<string, string> = {
  "subscription.created":           "Subscription created",
  "subscription.payment_confirmed": "Payment confirmed",
  "subscription.activated":         "Subscription activated",
  "subscription.past_due":          "Marked past due",
  "subscription.suspended":         "Subscription suspended",
  "subscription.reactivated":       "Subscription reactivated",
  "subscription.cancelled":         "Subscription cancelled"
};

export default async function AdminBillingPage() {
  const [subs, events] = await Promise.all([
    getAdminBillingSubscriptions(),
    getAdminBillingEvents(100)
  ]);
  const manualMode = !isRealBillingProviderConfigured();

  const stats = [
    { label: "Total",              value: subs.length },
    { label: "Pending payment",    value: subs.filter((s) => s.status === "pending_payment").length },
    { label: "Pending activation", value: subs.filter((s) => s.status === "pending_activation").length },
    { label: "Active",             value: subs.filter((s) => s.status === "active").length },
    { label: "Past due",           value: subs.filter((s) => s.status === "past_due").length },
    { label: "Suspended",          value: subs.filter((s) => s.status === "suspended").length }
  ];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Billing Management</h1>
            <p className="mt-1 text-sm text-slate-500">
              Manual payment confirmation, activation approval, and subscription lifecycle operations.
            </p>
          </div>
          {manualMode && (
            <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
              Manual billing mode
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      {manualMode && (
        <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-700">
          <strong>Manual billing workflow:</strong>{" "}
          Customer selects plan → <code className="rounded bg-blue-100 px-1">pending_payment</code> →{" "}
          <em>Confirm Payment</em> → <code className="rounded bg-blue-100 px-1">pending_activation</code> →{" "}
          <em>Approve Activation</em> → <code className="rounded bg-blue-100 px-1">active</code>.{" "}
          Use <em>Mark Past Due</em> when a recurring payment lapses (starts a 7-day grace period).
          Suspended subscriptions can be reactivated after payment recovery.
          All lifecycle changes notify the customer automatically.
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th className="px-4 py-3 font-medium text-slate-600">Organization</th>
              <th className="px-4 py-3 font-medium text-slate-600">Location</th>
              <th className="px-4 py-3 font-medium text-slate-600">Plan</th>
              <th className="px-4 py-3 font-medium text-slate-600">Scope</th>
              <th className="px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="px-4 py-3 font-medium text-slate-600">Period end</th>
              <th className="px-4 py-3 font-medium text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {subs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No subscriptions found.
                </td>
              </tr>
            ) : (
              subs.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{s.organizationName}</td>
                  <td className="px-4 py-3 text-slate-500">{s.locationName ?? "—"}</td>
                  <td className="px-4 py-3">
                    {s.planName ? (
                      <div>
                        <p className="font-medium text-slate-800">{s.planName}</p>
                        {s.recurringPriceCents > 0 && (
                          <p className="text-xs text-slate-400">
                            {formatCents(s.recurringPriceCents)}/{s.billingInterval}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400">{titleCase(s.planCode ?? "")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{titleCase(s.scope ?? "")}</td>
                  <td className="px-4 py-3">
                    <div className="space-y-1">
                      <StatusChip status={s.status} />
                      {s.paymentConfirmedAt && (
                        <p className="text-xs text-slate-400">Paid {formatDate(s.paymentConfirmedAt)}</p>
                      )}
                      {s.gracePeriodEndsAt && s.status === "past_due" && (
                        <p className="text-xs text-orange-500">Grace ends {formatDate(s.gracePeriodEndsAt)}</p>
                      )}
                      {s.suspendedAt && (
                        <p className="text-xs text-red-400">Suspended {formatDate(s.suspendedAt)}</p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(s.currentPeriodEnd)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1.5">
                      {s.status === "pending_payment" && (
                        <form action={adminConfirmPaymentAction}>
                          <input type="hidden" name="subscriptionId" value={s.id} />
                          <button
                            type="submit"
                            className="w-full rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
                          >
                            Confirm Payment
                          </button>
                        </form>
                      )}
                      {s.status === "pending_activation" && (
                        <form action={adminApproveActivationAction}>
                          <input type="hidden" name="subscriptionId" value={s.id} />
                          <button
                            type="submit"
                            className="w-full rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-1"
                          >
                            Approve Activation
                          </button>
                        </form>
                      )}
                      {s.status === "suspended" && (
                        <form action={adminReactivateAction}>
                          <input type="hidden" name="subscriptionId" value={s.id} />
                          <button
                            type="submit"
                            className="w-full rounded-md bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-1"
                          >
                            Reactivate
                          </button>
                        </form>
                      )}
                      {s.status === "active" && (
                        <form action={adminMarkPastDueAction}>
                          <input type="hidden" name="subscriptionId" value={s.id} />
                          <button
                            type="submit"
                            className="w-full rounded-md bg-orange-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-1"
                          >
                            Mark Past Due
                          </button>
                        </form>
                      )}
                      {!["pending_payment", "pending_activation", "active", "suspended"].includes(s.status) && (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Billing Events</h2>
          <p className="mt-0.5 text-xs text-slate-500">Lifecycle audit trail — most recent first.</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th className="px-4 py-3 font-medium text-slate-600">Event</th>
              <th className="px-4 py-3 font-medium text-slate-600">Organization</th>
              <th className="px-4 py-3 font-medium text-slate-600">Transition</th>
              <th className="px-4 py-3 font-medium text-slate-600">When</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {events.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  No billing events recorded yet.
                </td>
              </tr>
            ) : (
              events.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {EVENT_LABELS[ev.eventType] ?? titleCase(ev.eventType.replace(".", " "))}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{ev.organizationName}</td>
                  <td className="px-4 py-3">
                    {ev.previousStatus || ev.newStatus ? (
                      <span className="text-xs text-slate-500">
                        {ev.previousStatus ? <StatusChip status={ev.previousStatus} /> : <span className="text-slate-400">—</span>}
                        {" → "}
                        {ev.newStatus ? <StatusChip status={ev.newStatus} /> : <span className="text-slate-400">—</span>}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(ev.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
}
