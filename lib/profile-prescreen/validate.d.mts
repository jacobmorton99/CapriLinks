export type PrescreenSeverity = "info" | "warning";

export type PrescreenFlag = {
  code: string;
  field: string;
  severity: PrescreenSeverity;
  note: string;
  evidence: string;
};

export type PrescreenParsedResult = {
  status: "clean" | "needs_review";
  flags: PrescreenFlag[];
};

export function parsePrescreenJson(raw: string): PrescreenParsedResult;
