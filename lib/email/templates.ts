import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { EmailTemplate } from "./types";

// Safe variable substitution: replaces {{word}} only.
// Unknown keys are preserved verbatim — never silently dropped.
// No loops, conditionals, or code execution.
export function renderTemplate(template: string, variables: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) =>
    Object.prototype.hasOwnProperty.call(variables, key) ? String(variables[key]) : `{{${key}}}`
  );
}

// Defense-in-depth: reject any template containing execution-capable patterns.
// Templates are platform-controlled, so this guards against accidental injection.
export function validateTemplateSafety(template: string): void {
  const disallowed: Array<[RegExp, string]> = [
    [/<script/i, "script tag"],
    [/javascript:/i, "javascript: URI"],
    [/on\w+\s*=/i, "inline event handler"]
  ];
  for (const [pattern, label] of disallowed) {
    if (pattern.test(template)) {
      throw new Error(`Unsafe content detected in template: ${label}`);
    }
  }
}

export async function getActiveTemplate(templateKey: string): Promise<EmailTemplate | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("email_templates")
    .select("*")
    .eq("template_key", templateKey)
    .eq("is_active", true)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as EmailTemplate | null;
}

export async function renderEmailFromTemplate(
  templateKey: string,
  variables: Record<string, string>
): Promise<{ subject: string; textBody: string; htmlBody: string }> {
  const template = await getActiveTemplate(templateKey);
  if (!template) {
    throw new Error(`No active email template found for key: ${templateKey}`);
  }
  validateTemplateSafety(template.html_body_template);
  return {
    subject:  renderTemplate(template.subject_template, variables),
    textBody: renderTemplate(template.text_body_template, variables),
    htmlBody: renderTemplate(template.html_body_template, variables)
  };
}
