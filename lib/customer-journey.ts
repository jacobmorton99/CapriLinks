/**
 * What the customer actually does — four steps.
 *
 * The seven-stage list this replaced was CapriLinks' internal operational
 * checklist exposed as customer marketing. It made starting look harder than
 * it is: "Experience CapriLinks" is an optional pre-purchase demo rather than
 * activation, "Approve Activation" happens inside review and testing, "Go Live"
 * is the result of activation rather than another customer task, and the
 * configuration and verification stages are work CapriLinks performs, not work
 * the customer performs.
 *
 * The internal seven-stage progression is unchanged and still tracked for the
 * database, admin portal, support, and status reporting — see
 * INTERNAL_ACTIVATION_STAGES below. Only the public presentation is simplified.
 */
export const PUBLIC_CUSTOMER_JOURNEY = [
  {
    title: "Choose Your Package",
    description:
      "Compare Standard and Pro, select the location you're activating, and create your account."
  },
  {
    title: "Set Up Your Business",
    description:
      "Answer guided questions and connect the business information CapriLinks needs to work from."
  },
  {
    title: "Review and Test",
    description:
      "Review how your Workers will respond, complete a test interaction, and approve the setup."
  },
  {
    title: "Activate CapriLinks",
    description:
      "CapriLinks completes verification and turns on your approved Workers."
  }
] as const;

/**
 * The public footnote that keeps the four steps honest: the work removed from
 * the customer-facing list did not disappear, it is simply ours to do.
 */
export const PUBLIC_JOURNEY_FOOTNOTE =
  "CapriLinks handles configuration, safety checks, and readiness verification behind the scenes.";

/**
 * Internal operational stages. Retained verbatim for the database, admin
 * portal, support tooling, and status tracking. Never rendered as the public
 * customer journey — see PUBLIC_CUSTOMER_JOURNEY above.
 */
export const INTERNAL_ACTIVATION_STAGES = [
  "Package selected",
  "Account created",
  "Payment confirmed",
  "Setup completed",
  "Configuration verified",
  "Customer approved",
  "Live"
] as const;

export const PER_LOCATION_RULE =
  "Each location has one Business AI Profile, one subscription, one activation, and one Worker configuration set.";

/**
 * Product and legal have not yet published numeric usage or overage terms.
 * These disclosures keep the public flow honest until order-level values
 * become authoritative billing data.
 */
export const ORDER_USAGE_DISCLOSURES = {
  includedUsage:
    "The exact included allowance must be listed in the order you review before payment. The current public catalog does not publish a numeric allowance.",
  overage:
    "Any overage unit and rate must be listed in that same order before payment. The current public catalog does not publish an overage rate.",
  billing:
    "The monthly subscription and any activation fee apply to one location. Payment starts managed setup; go-live still requires configuration, review, testing, internal verification, and customer approval."
} as const;
