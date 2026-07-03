# Visibility Matrix

Use this matrix before adding a feature.

| Area | Customer Portal | Admin Portal | Infrastructure |
| --- | --- | --- | --- |
| Business AI Profile | View and edit business facts, hours, services, and handling rules | Review profile readiness | Source data for downstream systems |
| Communication Hub | Conversations, replies, bookings, follow-ups | Support review and escalation | Messaging providers and delivery webhooks |
| Leads | Pipeline, value, source, next step | Customer health and sales support | Lead scoring and enrichment jobs |
| Tasks | Team follow-ups and operational work | Activation and support work | Automation workflow execution |
| Customer AI Assistant | Explain portal state and review proposed drafts/actions | Review sensitive proposals and approval history | Provider-neutral inference gateway, policy engine, proposal ledger, and audit events |
| Notifications | Business events requiring attention | Customer and platform health alerts | Observability and reliability signals |

Customer-facing screens should describe outcomes. Admin screens may expose operational review states. Infrastructure details should stay behind APIs, jobs, logs, or internal tooling.
