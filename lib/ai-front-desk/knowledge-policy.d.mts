export type AiKnowledgeSourceType =
  | "business_identity"
  | "services"
  | "hours"
  | "service_area"
  | "faqs"
  | "policies"
  | "staff_directory"
  | "communication_rules"
  | "escalation_rules"
  | "lead_qualification_rules"
  | "website_knowledge";

export type AiKnowledgeSourceOrigin = "business_ai_profile" | "manual" | "website" | "imported";
export type AiKnowledgeSourceStatus = "active" | "archived";
export type AiKnowledgeHealth = "missing" | "incomplete" | "needs_review" | "ready" | "stale";

export const KNOWLEDGE_SOURCE_TYPES: AiKnowledgeSourceType[];
export const KNOWLEDGE_ORIGIN_PRIORITY: Record<AiKnowledgeSourceOrigin, number>;

export function priorityForOrigin(origin: AiKnowledgeSourceOrigin | string): number;

export function computeContentHealth(sourceType: AiKnowledgeSourceType, itemCount: number): AiKnowledgeHealth;

export function computeDisplayHealth(input: {
  sourceType: AiKnowledgeSourceType;
  itemCount: number;
  profileRevisionId: string | null;
  approvedRevisionId: string | null;
}): AiKnowledgeHealth;

export type ResolvableSource = {
  sourceType: AiKnowledgeSourceType;
  status: AiKnowledgeSourceStatus;
  priority: number;
  [key: string]: unknown;
};

export function resolveEffectiveSources<T extends ResolvableSource>(sources: T[]): T[];

export type KnowledgeReadinessSummary = {
  counts: Record<AiKnowledgeHealth, number>;
  total: number;
  allReady: boolean;
  hasBlockingGaps: boolean;
};

export function summarizeKnowledgeReadiness(sources: { health: AiKnowledgeHealth }[]): KnowledgeReadinessSummary;
