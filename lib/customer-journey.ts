export const PUBLIC_CUSTOMER_JOURNEY = [
  {
    title: "Choose a Package",
    description:
      "Compare what each package does, its AI Worker roster, per-location price, included usage, and main limitations."
  },
  {
    title: "Experience CapriLinks",
    description:
      "Answer a few questions and preview how CapriLinks would handle a real customer request using your business context. We confirm industry, channels, systems, location count, and package fit."
  },
  {
    title: "Create Your Account",
    description:
      "Create your login, select the location being activated, and review the full order before payment."
  },
  {
    title: "Complete Your Business Setup",
    description:
      "Complete the Setup Brief. CapriLinks configures the included Workers from the approved business information, rules, and knowledge sources."
  },
  {
    title: "Review and Test Your Workers",
    description:
      "Review responsibilities, responses, escalation, and handoff behavior, then run applicable call, message, and customer-request scenarios while CapriLinks completes verification."
  },
  {
    title: "Approve Activation",
    description:
      "Confirm the verified configuration is correct and authorize this location for activation."
  },
  {
    title: "Go Live",
    description:
      "CapriLinks activates the verified Workers and unlocks the portal for ongoing conversations, leads, tasks, notifications, usage, billing, and items needing attention."
  }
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
