import type { PrescreenFlag } from "./validate.d.mts";

export const DEFAULT_TIMEOUT_MS: number;

export type PrescreenProviderLike = {
  readonly name: string;
  screenProfile(request: unknown): Promise<{ status: "clean" | "needs_review"; flags: PrescreenFlag[]; model?: string | null }>;
};

export type PrescreenPersistedResult = {
  status: "clean" | "needs_review" | "unavailable";
  flags: PrescreenFlag[];
  checked_at: string;
  provider: string | null;
  model: string | null;
  rules_version: string;
  error: { code: string; message: string } | null;
};

export function shouldRunPrescreen(existingResult: unknown): boolean;

export function runPrescreen(params: {
  provider: PrescreenProviderLike | null;
  request: unknown;
  rulesVersion: string;
  timeoutMs?: number;
  now?: () => string;
}): Promise<PrescreenPersistedResult>;
