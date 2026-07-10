export const RULES_VERSION: string;
export const UNIVERSAL_RULES: string;

export type VerticalKey = "restoration" | "hvac" | "plumbing";

export const VERTICAL_RULE_PACKS: Record<VerticalKey, { label: string; keywords: string[]; guidance: string }>;

export function detectRelevantVerticals(searchText: string): VerticalKey[];
export function buildVerticalGuidance(verticalKeys: VerticalKey[]): string;
