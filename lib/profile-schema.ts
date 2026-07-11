import type { Json } from "@/lib/supabase/database.types";

export type BusinessIdentity = {
  businessName: string;
  legalName: string;
  websiteUrl: string;
  phone: string;
  address: string;
};

// `id` is optional and additive: only items created through a stable-identity
// entry point (manual "add" in the editor, or a future AI suggestion) carry
// one. Pre-existing items have none and are never retroactively assigned one
// — see the Phase 2 identity spike in the AI-Guided Profile Setup plan.
export type BusinessHour = { id?: string; day: string; value: string };
export type ProfileService = { id?: string; name: string; description?: string };
export type ServiceArea = { id?: string; name: string };
export type ProfileFaq = { id?: string; question: string; answer: string };
export type ProfilePolicy = { id?: string; name: string; description?: string };
export type StaffMember = { id?: string; name: string; role?: string; email?: string; phone?: string };
export type KnowledgeSource = { id?: string; name: string; type?: string; url?: string; priority?: string; status?: string };

function objectValue(value: Json): Record<string, Json | undefined> {
  return value && !Array.isArray(value) && typeof value === "object" ? value : {};
}

function text(value: Json | undefined) {
  return typeof value === "string" ? value : "";
}

function itemId(item: Record<string, Json | undefined>): string | undefined {
  return typeof item.id === "string" && item.id ? item.id : undefined;
}

function objectArray(value: Json): Record<string, Json | undefined>[] {
  return Array.isArray(value) ? value.map(objectValue).filter((item) => Object.keys(item).length > 0) : [];
}

export function parseBusinessIdentity(value: Json): BusinessIdentity {
  const item = objectValue(value);
  return {
    businessName: text(item.business_name),
    legalName: text(item.legal_name),
    websiteUrl: text(item.website_url),
    phone: text(item.phone),
    address: text(item.address)
  };
}

export function serializeBusinessIdentity(value: BusinessIdentity): Json {
  return {
    business_name: value.businessName,
    legal_name: value.legalName,
    website_url: value.websiteUrl,
    phone: value.phone,
    address: value.address
  };
}

export const parseHours = (value: Json): BusinessHour[] => objectArray(value).map((item) => ({ id: itemId(item), day: text(item.day), value: text(item.value) })).filter((item) => item.day && item.value);
export const parseServices = (value: Json): ProfileService[] => objectArray(value).map((item) => ({ id: itemId(item), name: text(item.name), description: text(item.description) || undefined })).filter((item) => item.name);
export const parseServiceAreas = (value: Json): ServiceArea[] => objectArray(value).map((item) => ({ id: itemId(item), name: text(item.name) })).filter((item) => item.name);
export const parseFaqs = (value: Json): ProfileFaq[] => objectArray(value).map((item) => ({ id: itemId(item), question: text(item.question), answer: text(item.answer) })).filter((item) => item.question && item.answer);
export const parsePolicies = (value: Json): ProfilePolicy[] => objectArray(value).map((item) => ({ id: itemId(item), name: text(item.name), description: text(item.description) || undefined })).filter((item) => item.name);
export const parseStaff = (value: Json): StaffMember[] => objectArray(value).map((item) => ({ id: itemId(item), name: text(item.name), role: text(item.role) || undefined, email: text(item.email) || undefined, phone: text(item.phone) || undefined })).filter((item) => item.name);
export const parseKnowledgeSources = (value: Json): KnowledgeSource[] => objectArray(value).map((item) => ({ id: itemId(item), name: text(item.name), type: text(item.type) || undefined, url: text(item.url) || undefined, priority: text(item.priority) || undefined, status: text(item.status) || undefined })).filter((item) => item.name);

function rows(value: FormDataEntryValue | null) {
  return String(value ?? "").split("\n").map((line) => line.trim()).filter(Boolean).map((line) => line.split("|").map((part) => part.trim()));
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Thrown when a supplied `_ids` sidecar fails validation. Callers (i.e.
// profileEditorAction) must let this propagate and abort the whole save
// rather than catching it per-field — see idList()'s comment for why.
export class ProfileIdSidecarError extends Error {
  constructor(fieldName: string) {
    super(`Invalid item identity data for "${fieldName}". Please refresh the page and try again.`);
    this.name = "ProfileIdSidecarError";
  }
}

// `ids` is an optional sidecar field: the editor sends a JSON array of ids
// (or null for id-less rows) in the same order and with the same inclusion
// filter as the pipe-delimited row text it accompanies, so `idList[i]` lines
// up with `rows(value)[i]`.
//
// Omitting the sidecar entirely is a valid, supported call shape (legacy
// callers like the onboarding wizard never send one) and degrades cleanly
// to "no ids". But once *supplied*, it is untrusted request data describing
// identity that provenance records (Phase 2b) will key off of, so it's
// validated strictly: length must exactly match `expectedLength` (the
// number of pipe-delimited rows being zipped against), every entry must be
// `null` or a well-formed UUID, and non-null UUIDs must be unique within
// the field. ANY violation — bad JSON, wrong length, a malformed entry, a
// duplicate — throws ProfileIdSidecarError rather than silently zipping (or
// dropping) it: once provenance rows exist, silently discarding a supplied-
// but-malformed sidecar would save the customer's content while orphaning
// or misattributing the identity provenance depends on, so the whole save
// must fail instead and leave the previous draft untouched.
function idList(ids: FormDataEntryValue | null | undefined, expectedLength: number, fieldName: string): (string | undefined)[] {
  if (ids == null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(ids));
  } catch {
    throw new ProfileIdSidecarError(fieldName);
  }
  if (!Array.isArray(parsed) || parsed.length !== expectedLength) throw new ProfileIdSidecarError(fieldName);

  const seen = new Set<string>();
  const result: (string | undefined)[] = [];
  for (const entry of parsed) {
    if (entry === null) {
      result.push(undefined);
      continue;
    }
    if (typeof entry !== "string" || !UUID_PATTERN.test(entry) || seen.has(entry)) throw new ProfileIdSidecarError(fieldName);
    seen.add(entry);
    result.push(entry);
  }
  return result;
}

export const hoursFromForm = (value: FormDataEntryValue | null, ids?: FormDataEntryValue | null): BusinessHour[] => {
  const parsedRows = rows(value);
  const ordered = idList(ids, parsedRows.length, "hours");
  return parsedRows.map(([day, schedule], i) => ({ id: ordered[i], day, value: schedule ?? "" })).filter((item) => item.day && item.value);
};
export const servicesFromForm = (value: FormDataEntryValue | null, ids?: FormDataEntryValue | null): ProfileService[] => {
  const parsedRows = rows(value);
  const ordered = idList(ids, parsedRows.length, "services");
  return parsedRows.map(([name, description], i) => ({ id: ordered[i], name, description: description || undefined })).filter((item) => item.name);
};
export const serviceAreasFromForm = (value: FormDataEntryValue | null, ids?: FormDataEntryValue | null): ServiceArea[] => {
  const parsedRows = rows(value);
  const ordered = idList(ids, parsedRows.length, "service_areas");
  return parsedRows.map(([name], i) => ({ id: ordered[i], name })).filter((item) => item.name);
};
export const faqsFromForm = (value: FormDataEntryValue | null, ids?: FormDataEntryValue | null): ProfileFaq[] => {
  const parsedRows = rows(value);
  const ordered = idList(ids, parsedRows.length, "faqs");
  return parsedRows.map(([question, answer], i) => ({ id: ordered[i], question, answer: answer ?? "" })).filter((item) => item.question && item.answer);
};
export const policiesFromForm = (value: FormDataEntryValue | null, ids?: FormDataEntryValue | null): ProfilePolicy[] => {
  const parsedRows = rows(value);
  const ordered = idList(ids, parsedRows.length, "policies");
  return parsedRows.map(([name, description], i) => ({ id: ordered[i], name, description: description || undefined })).filter((item) => item.name);
};
export const staffFromForm = (value: FormDataEntryValue | null, ids?: FormDataEntryValue | null): StaffMember[] => {
  const parsedRows = rows(value);
  const ordered = idList(ids, parsedRows.length, "staff_directory");
  return parsedRows.map(([name, role, email, phone], i) => ({ id: ordered[i], name, role: role || undefined, email: email || undefined, phone: phone || undefined })).filter((item) => item.name);
};
export const knowledgeSourcesFromForm = (value: FormDataEntryValue | null, ids?: FormDataEntryValue | null): KnowledgeSource[] => {
  const parsedRows = rows(value);
  const ordered = idList(ids, parsedRows.length, "knowledge_sources");
  return parsedRows.map(([name, type, url, priority, status], i) => ({ id: ordered[i], name, type: type || undefined, url: url || undefined, priority: priority || undefined, status: status || undefined })).filter((item) => item.name);
};

export const formatHours = (items: BusinessHour[]) => items.map((item) => `${item.day} | ${item.value}`).join("\n");
export const formatServices = (items: ProfileService[]) => items.map((item) => [item.name, item.description].filter(Boolean).join(" | ")).join("\n");
export const formatServiceAreas = (items: ServiceArea[]) => items.map((item) => item.name).join("\n");
export const formatFaqs = (items: ProfileFaq[]) => items.map((item) => `${item.question} | ${item.answer}`).join("\n");
export const formatPolicies = (items: ProfilePolicy[]) => items.map((item) => [item.name, item.description].filter(Boolean).join(" | ")).join("\n");
export const formatStaff = (items: StaffMember[]) => items.map((item) => [item.name, item.role, item.email, item.phone].filter(Boolean).join(" | ")).join("\n");
export const formatKnowledgeSources = (items: KnowledgeSource[]) => items.map((item) => [item.name, item.type, item.url, item.priority, item.status].filter(Boolean).join(" | ")).join("\n");

export function calculateProfileCompleteness(value: {
  primaryGoal: string;
  greeting: string;
  businessIdentity: BusinessIdentity;
  hours: BusinessHour[];
  services: ProfileService[];
  serviceAreas: ServiceArea[];
  faqs: ProfileFaq[];
  policies: ProfilePolicy[];
  staffDirectory: StaffMember[];
  communicationRules: string[];
  escalationRules: string[];
  leadQualificationRules: string[];
  workflowRules: string[];
  schedulingRules: string[];
  crmRules: string[];
  knowledgeSources: KnowledgeSource[];
}) {
  const checks = [
    Boolean(value.primaryGoal.trim()), Boolean(value.greeting.trim()), Boolean(value.businessIdentity.businessName.trim()),
    value.hours.length > 0, value.services.length > 0, value.serviceAreas.length > 0, value.faqs.length > 0,
    value.policies.length > 0, value.staffDirectory.length > 0, value.communicationRules.length > 0,
    value.escalationRules.length > 0, value.leadQualificationRules.length > 0, value.workflowRules.length > 0,
    value.schedulingRules.length > 0, value.crmRules.length > 0, value.knowledgeSources.length > 0
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
