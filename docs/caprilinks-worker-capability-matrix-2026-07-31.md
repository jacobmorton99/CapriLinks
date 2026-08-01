# CapriLinks customer-facing Worker capability matrix

**Assessment date:** 2026-07-31  
**Purpose:** Evidence used to approve, narrow, or reject public Worker claims. This is a content assessment only; it does not grant an entitlement, prove customer activation, or enable a runtime.

## Package assignment and commercial state

| Package | Canonical Worker roster | Current commercial treatment |
|---|---|---|
| Standard | AI Receptionist; AI Customer Care Representative | One Worker currently available through managed activation: AI Receptionist. Customer Care is planned and not currently available. |
| Pro | Standard roster; AI Follow-Up Representative; AI Office Manager; AI Dispatcher | Five-Worker canonical roster. One Worker currently available and four planned. Pro is not currently available for general purchase. |
| Enterprise | Same five canonical roles | Contract-defined. Roster ownership, production availability, integrations, activation, and pricing must be confirmed in writing. |

Package-roster inclusion, current production availability, and activation for an individual customer are separate states.

## Claim assessment

| Worker / claim | Classification | Implementation evidence | Public treatment |
|---|---|---|---|
| AI Receptionist answers a verified inbound phone path | Currently supported with managed activation | `lib/ai-voice/inbound-call.ts` resolves tenant, location, subscription, active service, approved revision, and endpoint before returning a Vapi assistant configuration. | Published with entitlement, profile, endpoint, testing, verification, and activation limitations. |
| AI Receptionist uses approved information for supported questions and intake | Currently supported | `lib/ai-voice/config-compiler.mjs` builds the prompt from the approved revision and gates FAQ, service-intake, and qualification content by effective capabilities. | Published narrowly for supported questions and intake; no promise of unrestricted answers. |
| AI Receptionist saves call evidence | Currently supported | `processVapiCallEvent` calls `record_worker_voice_event`; `202607130010_worker_operating_foundation.sql` persists the transcript, conversation, message, and call-intake record. | Published as transcript, summary, and intake-record storage. |
| AI Receptionist books, transfers, creates leads, or notifies staff | Not currently supported by the Worker runtime | `buildTools()` in `lib/ai-voice/config-compiler.mjs` returns an empty list; the prompt says no external action tools are connected. Voice-event persistence deliberately does not insert leads or notifications. | Rejected. These actions remain human-owned limitations. |
| AI Receptionist makes prices, diagnoses, availability, or service commitments | Not currently supported or authorized | The voice prompt prohibits invention and commitment-producing claims; no action tool authorizes them. | Rejected and stated as a human boundary. |
| AI Customer Care Representative performs routine customer resolution | Not currently supported | Registry component is `unimplemented.customer_care`, status `not_started`, with `production_execution` prohibited. | Canonical ownership may be shown, but the Worker must be labeled planned and unavailable. |
| Existing inbound SMS answering proves Customer Care is available | Partially supported infrastructure; not approved as a Worker claim | `lib/ai-front-desk/inbound-answer.ts` can generate a bounded reply behind entitlement, consent, outbound-mode, and provider gates. The canonical Customer Care runtime remains unimplemented. | Rejected as a Customer Care availability claim. |
| AI Follow-Up Representative runs outreach or reactivation sequences | Not currently supported | Registry component is `unimplemented.follow_up`, status `not_started`, with production execution prohibited. | Canonical ownership may be shown; production outreach claims are rejected and the Worker must be labeled planned. |
| Missed-call SMS proves the Follow-Up Worker is operational | Partially supported infrastructure; not the canonical Worker runtime | `ingest_missed_call` may enqueue one consent-gated transactional SMS, but that is not an ongoing Follow-Up Worker sequence. | Rejected as proof of the Follow-Up Worker. |
| AI Office Manager updates CRM, pipeline, tasks, or records | Not currently supported by a Worker | Registry component is `unimplemented.office_manager`, status `not_started`. Existing task controls are staff-operated portal actions. | Canonical ownership may be shown; production responsibilities are rejected and the Worker must be labeled planned. |
| AI Office Manager handles physical office duties, payroll, staff, vendors, or facilities | Not supported and outside role boundary | No implementation exists; the canonical role is digital administration only. | Rejected explicitly. |
| AI Dispatcher assigns or coordinates service work | Not currently supported by a Worker | Registry component is `unimplemented.dispatcher`, status `not_started`. Existing assignment controls are staff-operated. | Canonical ownership may be shown; production responsibilities are rejected and the Worker must be labeled planned. |
| AI Dispatcher knows live location, tracks vehicles, optimizes routes, reads field capacity, or integrates with field-service systems | Not currently supported | No provider, tool, or runtime implements these behaviors. | Rejected explicitly. |

## Governing public boundary

- A canonical package roster answers which role belongs to the package; it does not prove that the role is operational.
- Current availability answers whether a role has a production path that can enter managed activation today.
- Customer activation answers whether that available role has completed configuration, testing, verification, and approval for one customer.
- Manual portal controls, schema fields, entitlement flags, provider adapters, and partially built infrastructure are not presented as AI Worker execution by themselves.
- Standard is currently sold as the managed AI Receptionist release, not as two operating Worker runtimes.
- Pro remains unavailable for general purchase and checkout.
- Enterprise remains contact-only and contract-defined.
