# Vertical Review Templates — Restoration, HVAC, Plumbing

> **Internal setup/review guidance only. Not customer-facing product code, not
> a product feature, not wired into the Business AI Profile schema.** This
> document exists to make Business AI Profile review faster and more
> consistent for the first three outreach verticals by giving the reviewer a
> starting point — not a full profile to copy-paste unmodified. Every
> "what must be customized" section below is a hard requirement, not a
> suggestion: activating an uncustomized template is exactly the failure mode
> this doc exists to prevent.
>
> Scope: these templates are written for what **Standard** actually does today
> — missed-call capture, SMS follow-up, conversation history, team
> notifications, lead capture, managed activation. There is no AI-driven live
> qualification or triage in Standard. The "lead qualification questions" in
> each template are for the human team following up (and for future Pro-tier
> automation), not something the AI interrogates a caller with today.

## How to use this doc

1. When a Restoration, HVAC, or Plumbing prospect signs up, open the matching
   section below before starting their Business AI Profile review.
2. Use it to move faster on the ~80% that's common to the trade — not to skip
   customization. The "must customize" list is what separates a real profile
   from a template left unedited.
3. Run the admin review checklist for that vertical before approving
   activation, in addition to (not instead of) the general activation
   checklist.
4. If something in a real business's answers contradicts this template,
   the business's actual answers always win. This doc reflects common
   patterns, not universal truth.

---

## Restoration (water, fire, mold, storm damage)

### Common services
- Water damage extraction and structural drying
- Fire and smoke damage restoration
- Mold remediation and testing
- Storm/wind damage repair and board-up
- Sewage cleanup
- Contents cleaning and pack-out/pack-back
- Odor removal
- Insurance claim documentation assistance

### Common FAQs
- "Do you work directly with my insurance company?"
- "How fast can someone get here?"
- "Is the mold dangerous? Will you test for it?"
- "Do I need to leave my home while you work?"
- "How much is this going to cost?"
- "Do you offer 24/7 emergency response?"

### Missed-call/SMS follow-up style
Restoration callers are frequently in an active, high-anxiety emergency
(water actively spreading, fire just happened). The follow-up text should:
- Acknowledge urgency immediately — do not sound like a generic "thanks for
  contacting us" template.
- Confirm a team member has been notified now, not "during business hours."
- Avoid promising a specific arrival time unless the business has explicitly
  configured one.
- Stay calm and reassuring in tone — the customer is often mid-crisis.

### Escalation rules
Escalate to a human immediately (do not treat as a standard queued
follow-up) when the inbound message or call context indicates:
- Active/ongoing water intrusion or flooding
- Fire damage with any safety concern (structural, electrical)
- Any mention of gas smell or immediate danger to occupants
- After-hours contact during an active emergency — do not defer to
  next-business-day handling

### Lead qualification questions (for human follow-up / future Pro automation)
- What type of damage — water, fire, mold, or storm?
- Is the damage active/ongoing right now, or already stopped?
- Is anyone unsafe, displaced, or unable to stay in the property?
- Is insurance involved, and has a claim been filed?
- Residential or commercial property?
- Approximate size/scope of the affected area?
- When did the damage occur?

### Things the AI should never promise
- Specific insurance coverage or reimbursement amounts
- A guaranteed arrival time unless the business has explicitly configured one
- Mold test results, or any health/safety guarantee
- That a specific technician will be assigned
- A total cost before an in-person assessment

### What must be customized per business
- Actual service area/radius
- Whether they offer true 24/7 emergency response, or business-hours-only
- Which damage types they actually handle — not every restoration company
  does all four (water/fire/mold/storm)
- Insurance direct-billing partners, if any
- Whether they quote a response-time expectation at all, or explicitly
  decline to promise one
- Brand tone — calm/reassuring vs. efficient/direct

### Admin review checklist before activation
- [ ] Emergency keywords (flooding, fire, gas smell, "unsafe") are configured
      to trigger immediate human notification, not standard queued follow-up
- [ ] Service area and damage-type list have been corrected from the
      template defaults to match this specific business
- [ ] 24/7 emergency claim is only present if the business actually offers it
- [ ] No cost/insurance-coverage promises were left in from the template
- [ ] Ran a mock "active flooding, after-hours" test scenario end-to-end
      before approving go-live

---

## HVAC

### Common services
- AC repair and installation
- Furnace repair and installation
- Heat pump service
- Duct cleaning and repair
- Thermostat installation
- Seasonal maintenance/tune-ups
- Emergency no-heat / no-cool calls
- Indoor air quality (filters, purifiers)

### Common FAQs
- "How fast can you come out?"
- "Do you offer emergency or after-hours service?"
- "What's your service call fee?"
- "Do you install [specific brand]?"
- "Do you offer financing?"
- "Is my system still under warranty?"

### Missed-call/SMS follow-up style
Urgency should track outside conditions and vulnerability, not just "no
service." No AC during extreme heat or no heat during freezing conditions
deserves a more urgent tone than a routine maintenance request. Confirm
receipt, confirm a team member is following up, and note that same-day
service *may* be available without guaranteeing it unless configured.

### Escalation rules
Escalate immediately, not as a standard queued follow-up, when:
- No heat in freezing conditions or no AC in extreme heat, especially with
  vulnerable occupants mentioned (elderly, infants, medical equipment)
- Any mention of gas smell, carbon monoxide alarm, or an electrical
  burning smell — treat as a safety emergency
- For safety-emergency messages, never invent safety instructions — only
  relay guidance the business has explicitly pre-approved

### Lead qualification questions (for human follow-up / future Pro automation)
- System type — AC, furnace, or heat pump?
- Repair on an existing system, or a new install/quote request?
- Complete outage, or a partial/intermittent issue?
- Age of the system, if known?
- Is this a complete-loss-of-conditioning emergency?
- Residential or commercial property?
- Preferred contact method/timing?

### Things the AI should never promise
- An exact repair cost before diagnosis
- That a specific part is in stock
- A specific technician arrival window unless the business has configured one
- A repair-vs-replacement recommendation without an inspection
- Warranty coverage determinations

### What must be customized per business
- Brands actually serviced/certified for
- Service area
- True emergency/after-hours availability, and any after-hours surcharge
- Diagnostic/service-call fee, if the business discloses one
- Financing options actually offered
- Maintenance plan details, if any

### Admin review checklist before activation
- [ ] Safety-emergency keywords (gas smell, CO alarm, burning smell) trigger
      immediate human escalation
- [ ] Service area and serviced brands match this specific business, not
      the template defaults
- [ ] 24/7/emergency-service claim is only present if actually offered
- [ ] Service-call-fee disclosure matches actual policy (or is intentionally
      left out, by the business's choice)
- [ ] Ran a mock "no heat, elderly resident, winter" test scenario end-to-end
      before approving go-live

---

## Plumbing

### Common services
- Leak repair
- Drain cleaning/clog removal
- Water heater repair and installation
- Sewer line service
- Pipe repair/repiping
- Toilet and faucet repair/installation
- Sump pump service
- Emergency burst pipe/flooding response
- Gas line service (only for businesses that actually offer it)

### Common FAQs
- "How fast can you come out?"
- "Do you charge for an estimate/service call?"
- "Do you handle [specific issue]?"
- "Do you offer emergency or weekend service?"
- "What's your service call fee?"
- "Do you offer financing for larger repairs?"

### Missed-call/SMS follow-up style
Tone should match urgency: a burst pipe or active leak needs an immediate,
clearly urgent acknowledgment; a routine drain clog can use a calmer,
lower-urgency tone. Always confirm the message was received and give a
concrete next step, even when immediate dispatch isn't promised.

### Escalation rules
Escalate immediately, not as a standard queued follow-up, when the message
indicates:
- Active flooding or a burst pipe
- Sewage backup into a living space
- Gas line issues or a gas smell
- Water near electrical systems, or any other safety-related mention

### Lead qualification questions (for human follow-up / future Pro automation)
- Nature of the issue — leak, clog, no hot water, installation, other?
- Is water actively running or flooding right now?
- Location of the issue — kitchen, bath, basement, yard, main line?
- Is this an emergency, or can it wait for a scheduled visit?
- Residential or commercial property?
- Preferred contact time, if not urgent?

### Things the AI should never promise
- An exact cost before an in-person inspection
- A guaranteed same-day arrival unless the business has configured one
- That a specific fix will resolve the issue sight-unseen
- Warranty or guarantee terms not explicitly provided by the business
- DIY safety instructions (e.g., "shut off your main water valve") — only
  relay this kind of guidance if the business has explicitly pre-approved
  that specific wording for the AI to use

### What must be customized per business
- Actual service area
- True emergency/24-7 availability
- Service-call fee or estimate policy
- Specialty services actually offered (gas lines, sewer camera inspection,
  etc.) — do not assume every plumber offers every service in this list
- Financing/payment plan options

### Admin review checklist before activation
- [ ] Emergency keywords (flooding, burst pipe, sewage backup, gas) trigger
      immediate human escalation
- [ ] Any DIY safety guidance is either disabled entirely or uses wording the
      business has explicitly approved — never AI-invented safety advice
- [ ] Service area and hours match this specific business, not the template
      defaults
- [ ] Service-fee disclosure is accurate
- [ ] Ran a mock "active burst pipe" test scenario end-to-end before
      approving go-live
