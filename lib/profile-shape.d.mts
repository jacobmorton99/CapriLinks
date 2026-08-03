// Provider-neutral structural type shared by profile-consuming compilers.
// It deliberately contains no Profile Review Agent or legacy pre-screen
// behavior.
export type BusinessProfileRevisionLike = {
  businessIdentity?: { businessName?: string };
  primaryGoal?: string;
  greeting?: string;
  hours?: Array<{ day: string; value: string }>;
  services?: Array<{ name: string; description?: string }>;
  serviceAreas?: Array<{ name: string }>;
  faqs?: Array<{ question: string; answer: string }>;
  policies?: Array<{ name: string; description?: string }>;
  staffDirectory?: Array<{ name: string; role?: string }>;
  communicationRules?: string[];
  escalationRules?: string[];
  leadQualificationRules?: string[];
  workflowRules?: string[];
  schedulingRules?: string[];
  crmRules?: string[];
  knowledgeSources?: Array<{
    name: string;
    type?: string;
    status?: string;
  }>;
};
