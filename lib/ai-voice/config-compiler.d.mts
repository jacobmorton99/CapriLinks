import type { PrescreenRevisionLike } from "../profile-prescreen/serialize.d.mts";

export type MasterTemplateConfig = {
  modelProvider: string;
  model: string;
  voiceProvider: string;
  voiceId: string;
  transcriberProvider: string;
  transcriberModel: string;
  transcriberLanguage: string;
  templateVersion: string;
};

export function computeAssistantConfigFingerprint(params: {
  profileRevisionId?: string | null;
  planCode?: string | null;
  subscriptionStatus?: string | null;
  effectiveCapabilities?: string[];
  transferDestination?: string | null;
  templateVersion?: string | null;
}): string;

export function compileVapiAssistantConfig(params: {
  revision: PrescreenRevisionLike;
  planCode: string;
  effectiveCapabilities: string[];
  transferDestination?: string | null;
  masterTemplate: MasterTemplateConfig;
}): Record<string, unknown>;
