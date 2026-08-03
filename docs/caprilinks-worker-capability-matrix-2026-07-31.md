# CapriLinks customer-facing Worker capability matrix

**Assessment date:** 2026-07-31  
**Purpose:** Evidence used to approve, narrow, or reject public Worker claims. This is a content assessment only; it does not grant an entitlement or enable a runtime.

## Package assignment

| Package | Public Worker assignment | Treatment |
|---|---|---|
| Standard | AI Receptionist; AI Customer Care Representative | Two-Worker roster. Availability is shown per Worker. |
| Pro | Everything in Standard; AI Follow-Up Representative; AI Office Manager; AI Dispatcher | Five-Worker cumulative roster. Availability is shown per Worker. |
| Enterprise | Contract-defined | No fixed public Worker assignment or feature entitlement. |

## Claim assessment

| Worker / claim | Classification | Implementation evidence | Public treatment |
|---|---|---|---|
| AI Receptionist answers a verified inbound phone path | Currently supported with managed activation | `lib/ai-voice/inbound-call.ts` resolves tenant, location, subscription, active service, approved revision, and endpoint before returning a Vapi assistant configuration. | Published with entitlement, profile, endpoint, and activation limitations. |
| AI Receptionist uses approved information for supported questions and intake | Currently supported | `lib/ai-voice/config-compiler.mjs` builds the prompt from the approved revision and gates FAQ, service-intake, and qualification content by effective capabilities. | Published narrowly for supported questions and intake; no promise of unrestricted answers. |
| AI Receptionist saves call evidence | Currently supported | `processVapiCallEvent` calls `record_worker_voice_event`; `202607130010_worker_operating_foundation.sql` persists the transcript, conversation, message, and call-intake record. | Published as transcript, summary, and intake-record storage. |
| AI Receptionist books, transfers, creates leads, or notifies staff | Not currently supported by the Worker runtime | `buildTools()` in `lib/ai-voice/config-compiler.mjs` returns an empty list; the prompt says no external action tools are connected. The voice-event persistence function deliberately does not insert leads or notifications. | Rejected. These actions are listed as human-owned limitations. |
| AI Receptionist makes prices, diagnoses, availability, or service commitments | Not currently supported or authorized | The voice prompt prohibits invention and commitment-producing claims; no action tool authorizes them. | Rejected and stated as a human boundary. |
| AI Customer Care Representative performs routine customer resolution | Not currently supported | Registry component is `unimplemented.customer_care`, status `not_started`, with `production_execution` prohibited. | Ownership is published, but the Worker is labeled planned with no verified production responsibilities. |
| Existing inbound SMS answering proves Customer Care is available | Partially supported infrastructure; not approved as a Worker claim | `lib/ai-front-desk/inbound-answer.ts` can generate a bounded reply behind the `ai_front_desk` entitlement, consent, outbound-mode, and provider gates. The canonical Customer Care runtime is still unimplemented, and launch messaging-provider readiness is not proven. | Rejected as a Customer Care availability claim and omitted from advertised launch channels. |
| AI Follow-Up Representative runs outreach or reactivation sequences | Not currently supported | Registry component is `unimplemented.follow_up`, status `not_started`, with production execution prohibited. | Ownership is published; production outreach responsibilities are omitted and the Worker is labeled planned. |
| Missed-call SMS proves the Follow-Up Worker is operational | Partially supported infrastructure; not the canonical Worker runtime | `ingest_missed_call` may enqueue one consent-gated transactional SMS, but that is not an ongoing Follow-Up Worker sequence and remains subject to outbound/A2P readiness. | Rejected as proof of the Follow-Up Worker. |
| AI Office Manager updates CRM, pipeline, tasks, or records | Not currently supported by a Worker | Registry component is `unimplemented.office_manager`, status `not_started`. Task create/update paths are staff-operated portal actions protected by user permissions and entitlements. | Ownership is published; production responsibilities are omitted and the Worker is labeled planned. |
| AI Office Manager handles physical office duties, payroll, staff, vendors, or facilities | Not supported and outside role boundary | No implementation exists; the canonical role is digital administration only. | Rejected explicitly. |
| AI Dispatcher assigns or coordinates service work | Not currently supported by a Worker | Registry component is `unimplemented.dispatcher`, status `not_started`. Conversation assignment controls are staff-operated and do not implement dispatch automation. | Ownership is published; production responsibilities are omitted and the Worker is labeled planned. |
| AI Dispatcher knows live location, tracks vehicles, optimizes routes, reads field capacity, or integrates with field-service systems | Not currently supported | No provider, tool, or runtime implements these behaviors. | Rejected explicitly. |

## Governing public boundary

- A package roster answers **which role belongs to the package**; it does not prove that the role is operational.
- Availability answers **whether the role can be activated today**.
- A responsibility is shown under `Verified responsibilities today` only when a current implementation performs it.
- Manual portal controls, schema fields, entitlement flags, and provider adapters are not presented as AI Worker execution by themselves.
- Enterprise remains contact-only and contract-defined.
