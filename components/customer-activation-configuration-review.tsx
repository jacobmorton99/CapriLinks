import { CheckCircle2, Clock3, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { CustomerActivationApprovalForm } from "@/components/customer-activation-approval-form";
import type { CustomerActivationApprovalContext } from "@/lib/activation/customer-approval";
import type { ProfileRevisionView } from "@/lib/profile";
import type { PlanSlug } from "@/lib/site-data";
import { getWorkerDefinitionsForPackage, type WorkerDefinition } from "@/lib/workers/registry";

function recordText(
  value: Record<string, unknown> | undefined | null,
  key: string,
  fallback = "Not recorded"
) {
  const item = value?.[key];
  return typeof item === "string" && item.trim() ? item : fallback;
}

function prettyValue(value: string) {
  return value.replaceAll("_", " ");
}

function ReviewPanel({
  title,
  children
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-[#d7cbbb] bg-white/75 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9b783c]">
        {title}
      </p>
      <div className="mt-3 text-sm leading-6 text-[#3f3932]">{children}</div>
    </div>
  );
}

function RuleList({
  items,
  empty
}: {
  items: string[];
  empty: string;
}) {
  if (!items.length) {
    return <p className="text-[#6b6257]">{empty}</p>;
  }
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2">
          <CheckCircle2
            className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-700"
            aria-hidden
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function SetupBriefSection({
  title,
  children
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9b783c]">
        {title}
      </h4>
      <div className="mt-2 text-sm leading-6 text-[#3f3932]">{children}</div>
    </section>
  );
}

export function CustomerActivationConfigurationReview({
  revision,
  planSlug,
  context
}: {
  revision: ProfileRevisionView;
  planSlug: PlanSlug;
  context: CustomerActivationApprovalContext | null;
}) {
  const workers: readonly WorkerDefinition[] = getWorkerDefinitionsForPackage(planSlug);
  const route = context?.configuration.phone_routing_setup as
    | Record<string, unknown>
    | undefined;
  const endpoint = context?.configuration.destination_endpoint as
    | Record<string, unknown>
    | null
    | undefined;
  const verifications =
    (context?.configuration.phone_verifications as
      | Array<Record<string, unknown>>
      | undefined) ?? [];

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#b58d45]/35 bg-[#f4ead8] p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9b783c]">
          Exact review target
        </p>
        <p className="mt-2 font-semibold text-[#2f2a24]">
          Business AI Profile v{revision.versionNumber}
        </p>
        <p className="mt-1 text-xs leading-5 text-[#6b6257]">
          This is the approved revision pinned to this activation—not a newer
          working draft.
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <ReviewPanel title="Business information">
          <p className="font-semibold">
            {revision.businessIdentity.businessName || "Business name not recorded"}
          </p>
          <p className="mt-1 text-[#6b6257]">
            {revision.businessIdentity.phone || "Phone not recorded"}
            {revision.businessIdentity.address
              ? ` · ${revision.businessIdentity.address}`
              : ""}
          </p>
          <p className="mt-2 text-xs text-[#6b6257]">
            {revision.hours.length} hour entries · {revision.services.length} services ·{" "}
            {revision.serviceAreas.length} service areas
          </p>
        </ReviewPanel>

        <ReviewPanel title="Package Worker roster">
          <div className="space-y-3">
            {workers.map((worker) => (
              <div key={worker.roleId}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{worker.publicTitle}</p>
                  {worker.ownershipStatement ? (
                    <span className="rounded-full border border-[#cbb994] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6b6257]">
                      {worker.ownershipStatement}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs leading-5 text-[#6b6257]">
                  {worker.publicClaim}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 border-t border-[#e4dbcf] pt-3 text-xs leading-5 text-[#6b6257]">
            This roster shows the Workers included in your package and what
            each one owns. Only the Workers configured and verified for this
            location are activated. The approval fingerprint below binds the
            stored profile, package entitlement, route, endpoint, and test
            evidence.
          </p>
        </ReviewPanel>

        <ReviewPanel title="Responses & communication rules">
          {revision.greeting ? (
            <p className="mb-3 rounded-md bg-[#f8f2e8] p-3 text-[#51483e]">
              “{revision.greeting}”
            </p>
          ) : null}
          <RuleList
            items={revision.communicationRules}
            empty="No response rules are recorded for this revision."
          />
          <div className="mt-4 space-y-3 border-t border-[#e4dbcf] pt-3">
            {revision.faqs.map((faq) => (
              <div key={`${faq.question}-${faq.answer}`}>
                <p className="font-medium">{faq.question}</p>
                <p className="mt-1 text-[#6b6257]">{faq.answer}</p>
              </div>
            ))}
            {!revision.faqs.length ? (
              <p className="text-[#6b6257]">No approved FAQ responses.</p>
            ) : null}
          </div>
          <div className="mt-4 space-y-3 border-t border-[#e4dbcf] pt-3">
            {revision.policies.map((policy) => (
              <div key={`${policy.name}-${policy.description ?? ""}`}>
                <p className="font-medium">{policy.name}</p>
                {policy.description ? (
                  <p className="mt-1 text-[#6b6257]">{policy.description}</p>
                ) : null}
              </div>
            ))}
            {!revision.policies.length ? (
              <p className="text-[#6b6257]">No approved policies.</p>
            ) : null}
          </div>
        </ReviewPanel>

        <ReviewPanel title="Escalation & handoff behavior">
          <RuleList
            items={revision.escalationRules}
            empty="No escalation rules are recorded for this revision."
          />
          <p className="mt-3 text-xs text-[#6b6257]">
            {revision.staffDirectory.length
              ? `${revision.staffDirectory.length} staff contacts are available for reviewed handoffs.`
              : "No staff handoff contacts are recorded."}
          </p>
        </ReviewPanel>
      </div>

      <details className="rounded-xl border border-[#d7cbbb] bg-white/75" open>
        <summary className="cursor-pointer px-4 py-3 font-semibold text-[#2f2a24]">
          Full approved Setup Brief · Profile v{revision.versionNumber}
        </summary>
        <div className="grid gap-6 border-t border-[#e4dbcf] p-4 md:grid-cols-2">
          <SetupBriefSection title="Identity & goal">
            <p>{revision.businessIdentity.businessName || "No business name"}</p>
            <p>{revision.businessIdentity.legalName || "No legal name"}</p>
            <p>{revision.businessIdentity.phone || "No phone"}</p>
            <p>{revision.businessIdentity.address || "No address"}</p>
            <p>{revision.businessIdentity.websiteUrl || "No website"}</p>
            <p className="mt-2 text-[#6b6257]">
              {revision.primaryGoal || "No primary goal recorded."}
            </p>
          </SetupBriefSection>

          <SetupBriefSection title="Hours">
            {revision.hours.length
              ? revision.hours.map((item) => (
                  <p key={`${item.day}-${item.value}`}>
                    <span className="font-medium">{item.day}:</span> {item.value}
                  </p>
                ))
              : "No hours recorded."}
          </SetupBriefSection>

          <SetupBriefSection title="Services">
            {revision.services.length
              ? revision.services.map((item) => (
                  <p key={`${item.name}-${item.description ?? ""}`}>
                    <span className="font-medium">{item.name}</span>
                    {item.description ? ` · ${item.description}` : ""}
                  </p>
                ))
              : "No services recorded."}
          </SetupBriefSection>

          <SetupBriefSection title="Service areas">
            {revision.serviceAreas.length
              ? revision.serviceAreas.map((item) => (
                  <p key={item.name}>{item.name}</p>
                ))
              : "No service areas recorded."}
          </SetupBriefSection>

          <SetupBriefSection title="Staff & handoff contacts">
            {revision.staffDirectory.length
              ? revision.staffDirectory.map((item) => (
                  <p key={`${item.name}-${item.email ?? ""}-${item.phone ?? ""}`}>
                    <span className="font-medium">{item.name}</span>
                    {item.role ? ` · ${item.role}` : ""}
                    {item.email ? ` · ${item.email}` : ""}
                    {item.phone ? ` · ${item.phone}` : ""}
                  </p>
                ))
              : "No staff contacts recorded."}
          </SetupBriefSection>

          <SetupBriefSection title="Lead qualification rules">
            <RuleList
              items={revision.leadQualificationRules}
              empty="No lead qualification rules recorded."
            />
          </SetupBriefSection>

          <SetupBriefSection title="Scheduling rules">
            <RuleList
              items={revision.schedulingRules}
              empty="No scheduling rules recorded."
            />
          </SetupBriefSection>

          <SetupBriefSection title="CRM rules">
            <RuleList
              items={revision.crmRules}
              empty="No CRM rules recorded."
            />
          </SetupBriefSection>

          <SetupBriefSection title="Workflow rules">
            <RuleList
              items={revision.workflowRules}
              empty="No workflow rules recorded."
            />
          </SetupBriefSection>

          <SetupBriefSection title="Knowledge sources">
            {revision.knowledgeSources.length
              ? revision.knowledgeSources.map((item) => (
                  <p key={`${item.name}-${item.url ?? ""}`}>
                    <span className="font-medium">{item.name}</span>
                    {item.type ? ` · ${item.type}` : ""}
                    {item.url ? ` · ${item.url}` : ""}
                    {item.status ? ` · ${item.status}` : ""}
                  </p>
                ))
              : "No knowledge sources recorded."}
          </SetupBriefSection>
        </div>
      </details>

      <div className="grid gap-3 lg:grid-cols-[0.8fr_1.2fr]">
        <ReviewPanel title="Reviewed connection">
          {context ? (
            <>
              <p className="font-semibold capitalize">
                {prettyValue(recordText(route, "forwarding_method"))}
              </p>
              <p className="mt-1 text-[#6b6257]">
                {recordText(endpoint, "normalized_address")}
              </p>
              <p className="mt-2 text-xs text-[#6b6257]">
                Provider: {recordText(endpoint, "provider_key")} · Instructions:{" "}
                {recordText(route, "instruction_version")}
              </p>
            </>
          ) : (
            <p className="text-[#6b6257]">
              The exact route appears here after CapriLinks prepares the
              destination and instructions.
            </p>
          )}
        </ReviewPanel>

        <ReviewPanel title="Recorded test scenarios">
          {verifications.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {verifications.map((verification) => {
                const scenario = recordText(verification, "scenario");
                const status = recordText(verification, "status");
                const passed = status === "passed" || status === "not_applicable";
                return (
                  <div
                    key={`${scenario}-${recordText(verification, "id")}`}
                    className="flex items-start gap-2 rounded-md border border-[#e4dbcf] bg-[#fbf8f2] p-3"
                  >
                    {passed ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                        aria-hidden
                      />
                    ) : (
                      <Clock3
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                        aria-hidden
                      />
                    )}
                    <div>
                      <p className="font-medium capitalize">
                        {prettyValue(scenario)}
                      </p>
                      <p className="text-xs capitalize text-[#6b6257]">
                        {prettyValue(status)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[#6b6257]">
              Applicable call, notification, lead, voicemail, and rollback
              evidence appears here after testing.
            </p>
          )}
        </ReviewPanel>
      </div>
    </div>
  );
}

export function CustomerActivationApprovalPanel({
  context,
  canApprove,
  ready
}: {
  context: CustomerActivationApprovalContext | null;
  canApprove: boolean;
  ready: boolean;
}) {
  if (!context) {
    return (
      <div className="rounded-lg border border-[#d7cbbb] bg-white/75 p-4 text-sm leading-6 text-[#6b6257]">
        The approval record becomes available after the exact profile,
        subscription, phone route, and verification evidence are ready.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[#d7cbbb] bg-white/75 p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[#9b783c]"
            aria-hidden
          />
          <div className="min-w-0">
            <p className="font-semibold text-[#2f2a24]">
              Exact configuration fingerprint
            </p>
            <p className="mt-2 break-all font-mono text-xs leading-5 text-[#6b6257]">
              {context.configuration_hash}
            </p>
          </div>
        </div>
      </div>

      {context.customer_approved && context.approval ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
              aria-hidden
            />
            <div>
              <p className="font-semibold text-emerald-900">
                Customer activation approval recorded
              </p>
              <p className="mt-1 text-sm leading-6 text-emerald-800">
                Approved on{" "}
                {new Date(context.approval.approved_at).toLocaleString()} for
                this exact configuration.
              </p>
            </div>
          </div>
        </div>
      ) : canApprove ? (
        <CustomerActivationApprovalForm
          activationId={context.activation_id}
          configurationHash={context.configuration_hash}
          disabled={!ready}
        />
      ) : (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          An organization owner or admin must approve and authorize activation.
        </p>
      )}

      {!ready && !context.customer_approved ? (
        <p className="text-xs leading-5 text-[#6b6257]">
          Approval stays locked until payment, the approved profile, route,
          required test evidence, and launch confirmations all pass internal
          verification.
        </p>
      ) : null}
    </div>
  );
}
