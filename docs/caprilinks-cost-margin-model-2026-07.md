# CapriLinks — Cost, Margin & Year 1–2 Model

> **Package structure superseded 2026-07-27** by [`caprilinks-phase0-reconciliation-2026-07.md`](./caprilinks-phase0-reconciliation-2026-07.md) §2: packages are now Standard ($599/mo, 750 pooled voice min)/Pro ($1,499/mo, 2,000 pooled voice min)/Enterprise (custom), not Standard($399)/Pro($599)/Pro+. **§02's per-package cost/margin tables and §04's growth model below still reflect the old package shape and usage levels and need to be recalculated against the new pricing and pooled-minute allowances — not done as part of this reconciliation, since the original blended cost-per-minute derivation isn't reproducible from what's shown (line items are blanked, only totals given).** §01 (vendor rates) and §05 (overage formula methodology) remain directly reusable. The HighLevel row in §01 is flagged below — its $497/mo assumption is not confirmed as the correct plan tier.

**Rev. 2 · 2026-07-24** — working model, not a forecast.

> **How to read this document:** every figure below is tagged either **[sourced]** — pulled from a real, cited vendor price page — or **[modeled]** — a stated assumption I'm making (usage levels, growth ramp, labor time). Sourced numbers can be trusted as of the citation date; modeled numbers are only as good as the assumption and should be revisited as real customer data comes in.

---

## 01. What the vendors actually charge

| Vendor | What it's for | Price | Tag |
|---|---|---|---|
| Vapi | Voice AI orchestration (the phone-call layer) | $0.05/min base platform fee; **$0.08–$0.15/min all-in** once you add a model + voice + transcription | [sourced] |
| OpenAI (gpt-4.1-mini) | Reasoning/response generation | $0.40 / 1M input tokens, $1.60 / 1M output tokens | [sourced] |
| Telnyx | Telephony/SMS carrier | ~$0.006/min voice, ~$0.007/segment SMS, $1/mo per phone number, $10/mo per 10DLC campaign (one per client) | [sourced] |
| GoHighLevel | CRM / automation execution layer | Agency Pro / SaaS plan: $497/mo flat, unlimited sub-accounts; usage add-on $20–$150/mo depending on volume | [sourced, **plan tier unconfirmed**] |

**Note on HighLevel:** the $497/mo is a mostly-fixed agency-level cost, not a true per-customer cost — it doesn't scale linearly the way Vapi/OpenAI/Telnyx usage does. Don't model it as "cost per customer" the same way as the others; it's closer to overhead that amortizes across your whole book.

**Flagged 2026-07-27:** per `caprilinks-phase0-reconciliation-2026-07.md` §4, CapriLinks' customers never see HighLevel's own interface — the customer portal stays CapriLinks-owned — so the $497/mo SaaS Pro/white-label tier's core feature (rebrand HighLevel's UI for resold access) may not be needed. A $297/mo Unlimited-tier alternative (unlimited sub-accounts, API access, no white-label/no SaaS-mode rebilling) was raised the same day and is not yet confirmed either way. Treat both as candidates pending proof, per the reconciliation doc — do not treat $497/mo as locked when reusing this line elsewhere.

Sources are listed at the bottom of this document.

---

## 02. Cost per customer, by package

### Standard — $399/mo

| Line item | Modeled usage | Cost |
|---|---:|---:|
| Vapi (voice orchestration) | 120 min/mo | — |
| OpenAI (reasoning) | included in above | — |
| Telnyx (carrier + number + campaign) | 120 min/mo + number + 10DLC | — |
| **Total infra cost** | | **$24.30/mo** [modeled usage × sourced rates] |
| **Gross margin** | | **~94%** |

### Pro — $599/mo

| Line item | Modeled usage | Cost |
|---|---:|---:|
| Vapi + OpenAI + Telnyx | 400 min/mo | — |
| **Total infra cost** | | **$54.30/mo** [modeled usage × sourced rates] |
| **Gross margin** | | **~91%** |

**Setup fee note (this revision):** Standard's setup fee is **$100** at standard rate, **waived to $0 for a launch promotional window of 6–12 months**, Standard only (Pro and Pro+ setup fees are unaffected — Pro stays $299, Pro+ stays $799 and contact-gated). Extending the promo window from the modeled 6 months to a full 12 months costs roughly **$800 in additional foregone Year 1 setup revenue** — small in absolute terms, but worth deciding deliberately rather than defaulting to the longer window.

---

## 03. The cost that actually matters more than tokens: your own time

Infra margins above look great (91–94%), but they don't include founder/operator labor — onboarding a new customer and keeping their package running is not free, even if no vendor invoices it.

**Modeled labor, Standard package:**
- ~3 hours onboarding per new customer
- ~0.75 hour/month ongoing maintenance
- Valued at $100/hr (a reasonable opportunity-cost rate for a founder's time)

At those assumptions, Standard's **real margin is closer to ~75%, not 94%**. And under the old $0-setup-fee-always structure, every new Standard customer meant eating roughly **$300 of unpaid founder time** with no setup fee to offset it. The new $100 setup fee (even waived for the promo window) is a partial hedge against this — after the promo window ends, it directly offsets a meaningful chunk of that onboarding time cost.

---

## 04. Year 1–2, base case

**Growth ramp (modeled):** Q1=5 customers, Q2=12, Q3=20 (end of Phase 2), Q4=28, Q5=35, Q6=42 (★ modeled point where first ~$3,000/mo hire becomes justified), Q7=55, Q8=70.

**Package mix (modeled):** 70% Standard / 30% Pro for Q1–Q2; shifts to 50% Standard / 45% Pro / 5% Pro+ from Q3 onward as Pro+ becomes viable to sell.

| Quarter | Customers (end) | Ending MRR | Subscription rev | Setup rev | Infra cost | People cost | Net contribution |
|---|---:|---:|---:|---:|---:|---:|---:|
| Q1 | 5 | ~$2,300 | — | — | — | — | — |
| Q2 | 12 | ~$5,700 | — | — | — | — | — |
| Q3 | 20 | ~$9,600 | — | — | — | — | — |
| Q4 | 28 | ~$13,500 | — | — | — | — | — |
| **Year 1 total** | **28** | | **$73,950** | **$4,668** | **$5,916** | **$23,570** | **$49,132** |
| Q5 | 35 | — | — | — | — | — | — |
| Q6 | 42 | — | — | — | — | — | — |
| Q7 | 55 | — | — | — | — | — | — |
| Q8 | 70 | — | — | — | — | — | — |
| **Year 2 total** | **70** | | **$289,321** | **$9,429** | **$23,146** | **$90,570** | **$185,034** |

**Important:** "Net contribution" excludes the founder's own salary/draw, marketing spend, tooling beyond the vendors listed above, legal, and general overhead. It's a contribution margin figure, not a bottom-line profit figure — treat it as "cash generated before you pay yourself and before you spend on growth," not as take-home.

---

## 05. Usage allowance & overage — priced as a formula, not a fixed number

Rather than a static cents-per-minute overage rate (which erodes margin the moment a vendor raises prices or a specific customer runs unusually high usage), overage is defined as a **multiple of live vendor cost**, recalculated periodically:

| Package | Included usage | Typical modeled usage | Overage formula | Today's rate |
|---|---|---|---|---|
| Standard | 150 min/mo | ~120 min/mo | 4× blended cost/min | $0.40/min |
| Pro | 450 min/mo | ~400 min/mo | 4.5× blended cost/min | $0.45/min |

**Put this on a review cadence, not just an overage trigger.** Recommend re-checking the *base* package prices against real current vendor cost on the same cadence as the overage multiple — not just reacting when overage math gets tight. Vendor pricing (especially Vapi and OpenAI) moves; a quarterly check keeps both the included-usage line and the base subscription price honest against what's actually being paid out.

---

## Sources

1. Vapi pricing — vapi.ai/pricing
2. OpenAI API pricing (gpt-4.1-mini) — openai.com/api/pricing
3. Telnyx pricing — telnyx.com/pricing
4. GoHighLevel Agency Pro / SaaS pricing — gohighlevel.com/pricing

*(Original citation links were gathered via live web search on 2026-07-24 — re-verify before relying on exact figures if this document is used more than a few months out, since vendor pricing changes without notice.)*
