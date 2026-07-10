import type { VerticalTemplate } from "./template-schema.d.mts";

export const TEMPLATE_VERSION: string;
export const LOCKED_VERTICALS: readonly ["restoration", "hvac", "plumbing"];
export const SOURCE_DOC_PATH: string;
export const SOURCE_DOC_HASH: string;

export function hashSourceDocContent(content: string): string;

export const VERTICAL_TEMPLATES: Record<"restoration" | "hvac" | "plumbing", VerticalTemplate>;

export function detectLikelyVertical(searchText: string): string[];
export function getVerticalTemplate(key: string): VerticalTemplate | null;
