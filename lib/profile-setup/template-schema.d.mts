export type VerticalTemplateEscalation = {
  scenarios: string[];
  questions: string[];
};

export type VerticalTemplate = {
  key: string;
  label: string;
  keywords: string[];
  expectedServices: string[];
  commonFaqs: string[];
  escalation: VerticalTemplateEscalation;
  leadQualificationFields: string[];
  restrictedPromises: string[];
  customizationPoints: string[];
  reviewerChecklist: string[];
};

export function validateVerticalTemplate(template: unknown): asserts template is VerticalTemplate;
export function validateVerticalTemplateSet(templates: Record<string, unknown>): void;
