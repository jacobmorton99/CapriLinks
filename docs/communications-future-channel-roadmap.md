# Communications Future Channel Roadmap

## Current Boundary

The current milestone is the hardened SMS Runtime Foundation with Twilio as the first adapter. Core records use provider-neutral concepts: contacts, canonical addresses, channel capabilities, endpoints, conversations, messages, multipart content, assets, provider events, delivery attempts, consent, outbox, assignments, audit, and reliability events.

Business orchestration now uses provider-neutral ingress, delivery, and outbound dispatch contracts. Twilio-specific selection and webhook normalization are isolated in the provider registry and adapter layer. The current database RPCs remain SMS-specific because SMS is the only implemented channel; future channels should add channel-domain persistence services without duplicating Twilio orchestration.

## Required Shared Evolution

1. Server-side credential resolver supporting multiple provider accounts without storing secrets in tenant-readable tables.
2. Participants and sessions for multi-party or stateful communications.
3. Private object storage, signed access, malware scanning, and lifecycle workers for `communication_assets`.
4. Retention, deletion, legal hold, redaction, encryption, and audit policy by media type.
5. Channel-specific consent policy while retaining the existing consent ledger.
6. UI channel capability model rather than SMS-only presentation.

## Deferred Channels

### Calls

Add call sessions, call legs, participants, direction, state transitions, provider call IDs, recording policy, routing, and call-specific delivery events. Reuse contacts, identities, endpoints, conversations, assignments, provider events, audit, reliability, and entitlements.

### Voicemail

Add voicemail records associated with a call session and conversation, recording metadata, private storage references, duration, retention state, and review status.

### Transcription

Add transcript jobs, transcripts, timestamped segments, language, confidence, redaction state, model/vendor provenance, and retention. A transcript is derived data and must not overwrite the recording or message source.

### Web Chat

Add chat sessions, participants, connection/presence events, browser identity, session expiry, and abuse controls. Persist durable chat messages through the existing messages/conversations model.

### Email

Add provider-neutral email addresses, message headers, subject, threading identifiers, recipients, reply-to, HTML/text bodies, attachments, bounce/complaint events, and marketing consent distinctions.

### WhatsApp

Extend channel values additively, then add business account identifiers, template approval/version records, conversation-window enforcement, WhatsApp-specific consent evidence, and an adapter selected through the provider registry.

### MMS

Keep SMS/MMS in the messaging family but add message attachments, content type, size, checksum, provider media ID, malware scanning, private storage, lifecycle status, and capability/size enforcement per endpoint/provider.

## Sequencing Rule

Do not start any deferred channel until hosted SMS has production telemetry, failure data, operating procedures, and a completed post-launch review. The next provider/channel must extend the existing dispatch contracts and add its own channel-domain persistence without weakening the shared tenant, consent, outbox, audit, or reliability guarantees.

**Narrow override (2026-07-10):** Voice, specifically a Vapi-provider `Calls` pilot, is exempted from this rule for architecture validation and a single feature-flagged internal/single-location pilot only — not general customer rollout. Rationale: voice has become a core part of the actual Pro/Pro+ product design, not a speculative future channel, so learning whether the tenant-resolution/entitlement/fallback architecture holds up shouldn't wait for an unrelated SMS milestone. This override does **not** relax the rule itself for any other deferred channel, and it does **not** authorize production voice activation for real customers — that remains gated behind reliability, provisioning (see the Twilio Direct→ISV reclassification note in memory), compliance, telemetry, and completed operating procedures, exactly as this rule already requires for every other channel. See `lib/ai-voice/` and `supabase/migrations/202607100002_ai_voice_pilot_foundation.sql` for the pilot implementation, deliberately isolated from the SMS ingestion path (`ingestInboundMessage` is untouched).
