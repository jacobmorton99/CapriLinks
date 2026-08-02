import type { PlanSlug } from "@/lib/site-data";

type PackageCommercialDetails = {
  limitations: string[];
  supportedChannels: string[];
  requiredSystems: string[];
};

// Remapped 2026-07-27 (docs/caprilinks-phase0-reconciliation-2026-07.md §2 and §9b):
// "standard" now describes live answering/qualification (the real compiler still
// enforces the older, narrower boundary — see reconciliation doc §9b item 1, a
// registered Phase 1 blocker, not resolved here). "pro" now describes
// follow-through/CRM/dispatch. "pro_plus" is kept for type completeness only
// (PlanSlug still includes it); "enterprise" is the current public name for the
// same scoped, contact-gated engagement.
export const PACKAGE_COMMERCIAL_DETAILS: Record<PlanSlug, PackageCommercialDetails> = {
  standard: {
    limitations: [
      "Only the AI Receptionist has a production-capable runtime; the AI Customer Care Representative is planned and not yet available.",
      "The Receptionist requires an eligible subscription, active service, approved profile, verified phone endpoint, and managed activation.",
      "No external action tools are connected, so booking, transfer, lead creation, staff notification, pricing, and service commitments stay with your team."
    ],
    supportedChannels: [
      "One approved inbound phone path during managed activation",
      "Stored phone conversations, transcripts, summaries, and call-intake records",
      "No messaging channel is advertised as launch-ready"
    ],
    requiredSystems: [
      "An eligible location subscription and active service",
      "An approved Business AI Profile",
      "A verified phone endpoint and reviewed routing path"
    ]
  },
  pro: {
    limitations: [
      "Pro includes all five Workers, but Customer Care, Follow-Up, Office Manager, and Dispatcher do not have dedicated production runtimes today.",
      "Manual portal tasks, records, and inbox assignments are not represented as AI Worker execution.",
      "No automated follow-up, CRM action, scheduling, dispatch, or commitment is included in the current public capability claim."
    ],
    supportedChannels: [
      "The same verified inbound phone path described for Standard",
      "The same stored phone conversation and call-intake evidence described for Standard",
      "No additional production Worker channel is advertised today"
    ],
    requiredSystems: [
      "Everything required for Standard",
      "Human owners for follow-up, administrative work, assignment, and commitments while the added Workers remain planned",
      "A future reviewed activation path before any planned Worker is represented as operational"
    ]
  },
  pro_plus: {
    limitations: [
      "A scoped engagement, not unlimited automation.",
      "Scheduling, CRM, follow-up, and integrations are limited to the agreed process.",
      "Custom integration work is reviewed and priced separately, and Enterprise is not self-serve."
    ],
    supportedChannels: [
      "The approved Pro phone and follow-through experience",
      "Scoped follow-up channels documented in the confirmed engagement",
      "Portal conversations, leads, tasks, notifications, and workflow status when configured"
    ],
    requiredSystems: [
      "The systems and process owners identified during scoping",
      "Approved workflow, scheduling, CRM, escalation, and commitment rules",
      "A sandboxed test path for every connected workflow before production use"
    ]
  },
  enterprise: {
    limitations: [
      "Enterprise is a scoped, custom engagement, not a fixed self-serve feature set.",
      "No Worker assignment, integration, channel, availability, or outcome is promised until it is written into the confirmed scope.",
      "Enterprise pricing and implementation terms are quoted rather than published as fixed entitlements."
    ],
    supportedChannels: [
      "Defined in the confirmed engagement",
      "No fixed public channel list"
    ],
    requiredSystems: [
      "The systems and process owners identified during scoping",
      "Written Worker, channel, integration, approval, and commercial boundaries",
      "A reviewed test and approval path for every capability included in the engagement"
    ]
  }
};
