export const OUTPUT_INSTRUCTIONS: string;

export function buildSystemPrompt(): string;
export function buildUserPrompt(params: {
  universalRules: string;
  verticalGuidance: string;
  profileSummary: string;
}): string;
