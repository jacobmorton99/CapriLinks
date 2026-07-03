// Provider-neutral AI Front Desk answer contract. Mirrors the shape of
// lib/communications/providers/contracts.ts and lib/observability/provider.ts:
// a small interface every provider (noop today, OpenAI/Anthropic in Phase 5.4)
// implements identically, so callers never know which provider answered.

export type AiFrontDeskAnswerRequest = {
  question: string;
  organizationId: string;
  locationId: string;
  businessAiProfileId?: string;
  // The single resolved, source-grounded knowledge entry the answer engine
  // (lib/ai-front-desk/answer-engine.ts) has already decided is safe to
  // answer from. Phase 5.4: a live provider may use this to phrase a better
  // answer, but it never decides confidence/fallback/escalation — the engine
  // only calls a provider at all once it has independently determined the
  // question is answerable, and only ever uses provider text in that case.
  groundingContext?: {
    sourceType: string;
    title: string;
    summary: string | null;
  };
};

export type AiFrontDeskAnswerResult = {
  providerName: string;
  answer: string;
  // 0-100. Phase 5.3 defines the thresholds that drive escalation/fallback
  // behavior; providers only need to report their own confidence honestly.
  confidence: number;
  // True once a provider grounds its answer in an actual knowledge source
  // record (Phase 5.2+). The noop provider never sets this.
  sourceGrounded: boolean;
  // True when the provider believes a human should take over instead of
  // (or in addition to) its answer.
  escalate: boolean;
};

export interface AiFrontDeskProvider {
  readonly name: string;
  isConfigured(): boolean;
  answerQuestion(request: AiFrontDeskAnswerRequest): Promise<AiFrontDeskAnswerResult>;
}
