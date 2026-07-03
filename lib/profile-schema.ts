import type { Json } from "@/lib/supabase/database.types";

export type BusinessIdentity = {
  businessName: string;
  legalName: string;
  websiteUrl: string;
  phone: string;
  address: string;
};

export type BusinessHour = { day: string; value: string };
export type ProfileService = { name: string; description?: string };
export type ServiceArea = { name: string };
export type ProfileFaq = { question: string; answer: string };
export type ProfilePolicy = { name: string; description?: string };
export type StaffMember = { name: string; role?: string; email?: string; phone?: string };
export type KnowledgeSource = { name: string; type?: string; url?: string; priority?: string; status?: string };

function objectValue(value: Json): Record<string, Json | undefined> {
  return value && !Array.isArray(value) && typeof value === "object" ? value : {};
}

function text(value: Json | undefined) {
  return typeof value === "string" ? value : "";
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

export const parseHours = (value: Json): BusinessHour[] => objectArray(value).map((item) => ({ day: text(item.day), value: text(item.value) })).filter((item) => item.day && item.value);
export const parseServices = (value: Json): ProfileService[] => objectArray(value).map((item) => ({ name: text(item.name), description: text(item.description) || undefined })).filter((item) => item.name);
export const parseServiceAreas = (value: Json): ServiceArea[] => objectArray(value).map((item) => ({ name: text(item.name) })).filter((item) => item.name);
export const parseFaqs = (value: Json): ProfileFaq[] => objectArray(value).map((item) => ({ question: text(item.question), answer: text(item.answer) })).filter((item) => item.question && item.answer);
export const parsePolicies = (value: Json): ProfilePolicy[] => objectArray(value).map((item) => ({ name: text(item.name), description: text(item.description) || undefined })).filter((item) => item.name);
export const parseStaff = (value: Json): StaffMember[] => objectArray(value).map((item) => ({ name: text(item.name), role: text(item.role) || undefined, email: text(item.email) || undefined, phone: text(item.phone) || undefined })).filter((item) => item.name);
export const parseKnowledgeSources = (value: Json): KnowledgeSource[] => objectArray(value).map((item) => ({ name: text(item.name), type: text(item.type) || undefined, url: text(item.url) || undefined, priority: text(item.priority) || undefined, status: text(item.status) || undefined })).filter((item) => item.name);

function rows(value: FormDataEntryValue | null) {
  return String(value ?? "").split("\n").map((line) => line.trim()).filter(Boolean).map((line) => line.split("|").map((part) => part.trim()));
}

export const hoursFromForm = (value: FormDataEntryValue | null): BusinessHour[] => rows(value).map(([day, schedule]) => ({ day, value: schedule ?? "" })).filter((item) => item.day && item.value);
export const servicesFromForm = (value: FormDataEntryValue | null): ProfileService[] => rows(value).map(([name, description]) => ({ name, description: description || undefined })).filter((item) => item.name);
export const serviceAreasFromForm = (value: FormDataEntryValue | null): ServiceArea[] => rows(value).map(([name]) => ({ name })).filter((item) => item.name);
export const faqsFromForm = (value: FormDataEntryValue | null): ProfileFaq[] => rows(value).map(([question, answer]) => ({ question, answer: answer ?? "" })).filter((item) => item.question && item.answer);
export const policiesFromForm = (value: FormDataEntryValue | null): ProfilePolicy[] => rows(value).map(([name, description]) => ({ name, description: description || undefined })).filter((item) => item.name);
export const staffFromForm = (value: FormDataEntryValue | null): StaffMember[] => rows(value).map(([name, role, email, phone]) => ({ name, role: role || undefined, email: email || undefined, phone: phone || undefined })).filter((item) => item.name);
export const knowledgeSourcesFromForm = (value: FormDataEntryValue | null): KnowledgeSource[] => rows(value).map(([name, type, url, priority, status]) => ({ name, type: type || undefined, url: url || undefined, priority: priority || undefined, status: status || undefined })).filter((item) => item.name);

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
