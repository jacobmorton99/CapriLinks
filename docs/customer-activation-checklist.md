# Customer Activation Checklist

> **Internal operations doc only. Not code, not UI, not automated.** This is
> the repeatable process for taking a customer from signup to live service,
> written so someone other than Jacob could follow it.
>
> **We install it. We review it. We activate it. We monitor it.**

---

## 1. Pre-activation prerequisites

- [ ] Customer signup complete (organization + location created)
- [ ] Package selected (Standard / Pro / Pro+)
- [ ] Payment confirmed. **Stripe is currently on hold**, so this is done via
      manual admin confirmation (`adminConfirmPaymentAction` →
      `confirm_subscription_payment`, moves the subscription off
      `pending_payment`) — this is the standard path right now, not a
      fallback. Revisit this checklist item once Stripe is reactivated.
- [ ] Business AI Profile submitted by the customer
- [ ] Customer business/legal details collected if needed for A2P
      registration (legal business name, EIN, business address, website) —
      required before that client's own A2P Brand/Campaign can be submitted;
      see `docs/hosted-sms-operational-runbook.md` ("Multi-Tenant A2P
      Registration Model") — each client needs their own registration, this
      is not a one-time platform-wide step

---

## 2. Business AI Profile review

- [ ] Review business identity (business name, contact info)
- [ ] Review services offered
- [ ] Review hours and service area
- [ ] Review FAQs and policies
- [ ] Apply the matching vertical template if this customer is Restoration,
      HVAC, or Plumbing — see `docs/vertical-review-templates.md`. For any
      other vertical, review from scratch (no template yet).
- [ ] Identify anything missing, vague, or risky before approving
- [ ] **Confirm the safety rule:** the AI must not invent DIY/safety
      guidance. It may only relay safety wording the business has
      explicitly approved — especially for flooding, gas smells, sewage
      backup, electrical/gas/HVAC hazards, and plumbing emergencies. If the
      profile doesn't address this, add explicit guardrail language before
      approving.
- [ ] Approve the revision (`approve_business_ai_profile_revision`) only
      after every item above is checked, not before

---

## 3. Communication setup

- [ ] SMS endpoint provisioned (`communication_endpoints`, `channel='sms'`)
- [ ] Phone endpoint provisioned if missed-call follow-up is included in
      this customer's package (`channel='phone'`)
- [ ] `provider_account_reference` matches this customer's actual
      Twilio/Telnyx account — not a copy-pasted value from another customer
- [ ] `test_allowlist` mode confirmed and `COMMUNICATION_SMS_TEST_ALLOWLIST`
      set correctly before any test send
- [ ] A2P campaign status checked for this specific client
      (`capabilities.a2p_10dlc_status`) — do not assume "pending" means
      "in progress somewhere," confirm it against the actual Twilio/Telnyx
      account
- [ ] Webhook URLs configured and verified for this endpoint (inbound,
      status callback, and voice inbound if phone channel is enabled)

---

## 4. Testing checklist

- [ ] Inbound SMS received and visible in the system
- [ ] Outbound SMS test sent — only to an allowlisted number, never a real
      customer number, while in `test_allowlist` mode
- [ ] Missed-call flow tested end-to-end if this package includes it
- [ ] Communication Hub displays the test conversation correctly
- [ ] A notification was created for the test conversation/lead
- [ ] Support ticket flow checked, if this customer's package surfaces one
- [ ] Email provider configured and tested if this activation depends on a
      real email send (confirm `RESEND_API_KEY` and a Resend-verified
      `EMAIL_FROM_ADDRESS` are set — otherwise email is silently using the
      stub provider; check server logs for the stub warning)

---

## 5. Admin approval / go-live

- [ ] Business AI Profile revision approved
- [ ] Activation status updated to reflect go-live
      (`activate_business_ai_profile`, upserts `activated_services`)
- [ ] Customer dashboard reflects the service as active
- [ ] Customer notified that their system is live
- [ ] Known limitations documented and communicated to the customer (e.g.,
      no voice/IVR/recording yet, SMS-only replies, any vertical-specific
      gaps not yet covered by a template)

---

## 6. Post-activation monitoring

- [ ] First 24–72 hour check — confirm the endpoint is actually receiving
      and processing traffic, not just configured
- [ ] Review the first few real conversations for quality and tone
- [ ] Check for failed outbox/delivery attempts (communication and email
      outbox dead-letter/failed items for this customer)
- [ ] Confirm notifications are firing correctly for this customer's real
      traffic, not just the test send
- [ ] Confirm the customer understands how to escalate an issue or request
      a profile update

---

## 7. Activation notes to track

For every activation, record:

- Activation date
- Plan (Standard / Pro / Pro+)
- Vertical (Restoration / HVAC / Plumbing / other)
- Provider (Twilio / Telnyx)
- Phone number
- A2P status at go-live
- Reviewer (who ran this checklist)
- Issues found during review/testing
- Time spent onboarding (for tracking the review-time bottleneck — see the
  growth-bottlenecks tracking from this project's planning notes)
