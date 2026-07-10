// Builds the plain-text profile summary fed to the pre-screen prompt, and the
// short search text used to detect which vertical(s) are relevant. Pure
// string building — no I/O, so directly unit-testable.

function section(title, lines) {
  if (!lines.length) return `${title}: (none provided)`;
  return `${title}:\n${lines.map((line) => `- ${line}`).join("\n")}`;
}

export function serializeRevisionForPrescreen(revision) {
  const identity = revision.businessIdentity || {};
  const parts = [
    `Business name: ${identity.businessName || "(not provided)"}`,
    `Primary goal: ${revision.primaryGoal || "(not provided)"}`,
    `Greeting: ${revision.greeting || "(not provided)"}`,
    section("Hours", (revision.hours || []).map((item) => `${item.day}: ${item.value}`)),
    section("Services", (revision.services || []).map((item) => (item.description ? `${item.name} — ${item.description}` : item.name))),
    section("Service areas", (revision.serviceAreas || []).map((item) => item.name)),
    section("FAQs", (revision.faqs || []).map((item) => `Q: ${item.question} | A: ${item.answer}`)),
    section("Policies", (revision.policies || []).map((item) => (item.description ? `${item.name} — ${item.description}` : item.name))),
    section("Staff", (revision.staffDirectory || []).map((item) => [item.name, item.role].filter(Boolean).join(" — "))),
    section("Communication rules", revision.communicationRules || []),
    section("Escalation rules", revision.escalationRules || []),
    section("Lead qualification rules", revision.leadQualificationRules || []),
    section("Workflow rules", revision.workflowRules || []),
    section("Scheduling rules", revision.schedulingRules || []),
    section("CRM rules", revision.crmRules || []),
    section("Knowledge sources", (revision.knowledgeSources || []).map((item) => [item.name, item.type].filter(Boolean).join(" — ")))
  ];
  return parts.join("\n\n");
}

export function buildServiceSearchText(revision) {
  const identity = revision.businessIdentity || {};
  const services = (revision.services || [])
    .map((item) => `${item.name || ""} ${item.description || ""}`)
    .join(" ");
  return [identity.businessName, revision.primaryGoal, services].filter(Boolean).join(" ");
}
