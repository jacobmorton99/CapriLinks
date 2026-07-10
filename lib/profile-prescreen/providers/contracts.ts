// Provider-neutral contract for the AI profile pre-screen. Deliberately
// separate from lib/ai-front-desk/providers/contracts.ts: that interface is
// for live, customer-facing runtime answering (governed by "never invent
// safety instructions" because it talks to callers in real time). This one
// is an internal tool reading already-submitted, human-authored profile
// content — a different risk profile, so it gets its own contract rather
// than overloading the front-desk one.

export type ProfilePrescreenSeverity = "info" | "warning";

export type ProfilePrescreenFlag = {
  code: string;
  field: string;
  severity: ProfilePrescreenSeverity;
  note: string;
  evidence: string;
};

export type ProfilePrescreenRequest = {
  organizationId: string;
  systemPrompt: string;
  userPrompt: string;
};

export type ProfilePrescreenProviderResult = {
  status: "clean" | "needs_review";
  flags: ProfilePrescreenFlag[];
  model: string;
};

export interface ProfilePrescreenProvider {
  readonly name: string;
  isConfigured(): boolean;
  screenProfile(request: ProfilePrescreenRequest): Promise<ProfilePrescreenProviderResult>;
}
