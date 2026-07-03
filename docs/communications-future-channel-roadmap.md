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
