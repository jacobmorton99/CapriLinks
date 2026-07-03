import type { AiKnowledgeSourceType, AiKnowledgeHealth } from "./knowledge-policy.mjs";

export const ANSWERABLE_SOURCE_TYPES: AiKnowledgeSourceType[];
export const CONFIDENCE_ESCALATION_THRESHOLD: number;

export type EscalationSignals = {
  policySensitive: boolean;
  needsHuman: boolean;
  urgentUnqualified: boolean;
};

export type FallbackCategory =
  | "unknown_answer"
  | "missing_knowledge"
  | "stale_knowledge"
  | "unsupported_request"
  | "needs_human";

export type EscalationReason =
  | "needs_human"
  | "policy_sensitive"
  | "urgent_unqualified"
  | "missing_source"
  | "stale_source"
  | "low_confidence";

export type EvaluatedSource = {
  title: string;
  summary: string | null;
  health: AiKnowledgeHealth;
};

export const FALLBACK_TEMPLATES: Record<FallbackCategory, string>;

export function classifyQuestionSourceType(question: string): AiKnowledgeSourceType | null;

export function detectEscalationSignals(question: string): EscalationSignals;

export function computeConfidence(input: {
  matchedSourceType: AiKnowledgeSourceType | null;
  source: EvaluatedSource | null;
  escalationSignals: EscalationSignals;
}): number;

export function decideFallback(input: {
  matchedSourceType: AiKnowledgeSourceType | null;
  source: EvaluatedSource | null;
  confidence: number;
  escalationSignals: EscalationSignals;
}): FallbackCategory | null;

export function decideEscalation(input: {
  confidence: number;
  source: EvaluatedSource | null;
  escalationSignals: EscalationSignals;
}): { escalate: boolean; reasons: EscalationReason[] };

export function buildGroundedAnswer(source: EvaluatedSource): string;

export type EvaluatedQuestion = {
  matchedSourceType: AiKnowledgeSourceType | null;
  escalationSignals: EscalationSignals;
  confidence: number;
  fallbackCategory: FallbackCategory | null;
  escalation: { escalate: boolean; reasons: EscalationReason[] };
  answer: string;
};

export function evaluateQuestion(input: { question: string; source: EvaluatedSource | null }): EvaluatedQuestion;
