// Strict shape validation/normalization for a pre-screen provider's raw JSON
// output. Shared by every provider so a malformed or hallucinated response
// throws (and becomes an "unavailable" result upstream) instead of silently
// persisting garbage the admin UI would eventually have to trust.

const VALID_SEVERITIES = new Set(["info", "warning"]);
const VALID_STATUSES = new Set(["clean", "needs_review"]);
const MAX_FLAGS = 15;
const MAX_FIELD_LENGTH = 200;
const MAX_TEXT_LENGTH = 1000;

function truncate(value, max) {
  const str = String(value ?? "");
  return str.length > max ? str.slice(0, max) : str;
}

function stripCodeFence(raw) {
  const trimmed = String(raw ?? "").trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1] : trimmed;
}

export function parsePrescreenJson(raw) {
  let data;
  try {
    data = JSON.parse(stripCodeFence(raw));
  } catch {
    throw new Error("Profile pre-screen provider returned invalid JSON");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Profile pre-screen provider returned a non-object payload");
  }
  if (!VALID_STATUSES.has(data.status)) {
    throw new Error("Profile pre-screen provider returned an invalid status");
  }
  if (!Array.isArray(data.flags)) {
    throw new Error("Profile pre-screen provider returned a non-array flags field");
  }
  if (data.flags.length > MAX_FLAGS) {
    throw new Error("Profile pre-screen provider returned too many flags");
  }
  if (data.status === "clean" && data.flags.length > 0) {
    throw new Error("Profile pre-screen provider returned clean status with flags present");
  }
  if (data.status === "needs_review" && data.flags.length === 0) {
    throw new Error("Profile pre-screen provider returned needs_review status with no flags");
  }

  const flags = data.flags.map((flag, index) => {
    if (!flag || typeof flag !== "object") throw new Error(`Profile pre-screen flag ${index} is not an object`);
    if (typeof flag.code !== "string" || !flag.code.trim()) throw new Error(`Profile pre-screen flag ${index} is missing a code`);
    if (typeof flag.field !== "string" || !flag.field.trim()) throw new Error(`Profile pre-screen flag ${index} is missing a field`);
    if (!VALID_SEVERITIES.has(flag.severity)) throw new Error(`Profile pre-screen flag ${index} has an invalid severity`);
    if (typeof flag.note !== "string" || !flag.note.trim()) throw new Error(`Profile pre-screen flag ${index} is missing a note`);
    if (typeof flag.evidence !== "string" || !flag.evidence.trim()) throw new Error(`Profile pre-screen flag ${index} is missing evidence`);
    return {
      code: truncate(flag.code.trim(), MAX_FIELD_LENGTH),
      field: truncate(flag.field.trim(), MAX_FIELD_LENGTH),
      severity: flag.severity,
      note: truncate(flag.note.trim(), MAX_TEXT_LENGTH),
      evidence: truncate(flag.evidence.trim(), MAX_TEXT_LENGTH)
    };
  });

  return { status: data.status, flags };
}
