export type Organization = {
  id: string;
  name: string;
  subscriptionPlan?: "Communication Hub" | "AI Front Desk" | "AI Business Operations";
  billingEmail?: string;
};

export type Location = {
  id: string;
  organizationId: string;
  name: string;
  address: string;
  timezone: string;
  isActive: boolean;
};

export type PlatformRole = "platform_admin" | "operations" | "support" | "billing_admin" | "analyst";
export type OrganizationRole = "owner" | "admin" | "manager" | "staff";
export type MemberRole = OrganizationRole;

export type OrganizationMember = {
  id: string;
  organizationId: string;
  userId: string;
  fullName: string;
  email: string;
  role: MemberRole;
  status: "invited" | "active" | "disabled";
  locationIds: string[];
};

export type BusinessAIProfile = {
  id: string;
  organizationId: string;
  locationId: string;
  businessName: string;
  status: "Draft" | "In Review" | "Active";
  profileStrength: number;
  primaryGoal: string;
  greeting: string;
  serviceAreas: string[];
  services: string[];
  hours: Array<{ day: string; value: string }>;
  handlingRules: string[];
  knowledgeSources: Array<{ name: string; status: "Ready" | "Needs Review" }>;
  profileHealth: "Healthy" | "Needs Review" | "Action Required";
};

export type ActivatedService = {
  id: string;
  organizationId: string;
  locationId: string;
  businessAIProfileId: string;
  serviceType: "Communication Hub" | "AI Front Desk" | "AI Business Operations";
  status: "Setup" | "Active" | "Paused" | "Cancelled";
  monthlyPrice: string;
  setupPrice: string;
  activatedAt?: string;
};

export type ManagedActivation = {
  id: string;
  organizationId: string;
  locationId: string;
  businessAIProfileId: string;
  status: "Queued" | "Profile Review" | "Testing" | "Ready for Go Live" | "Live" | "Blocked";
  owner: string;
  checklist: Array<{ label: string; status: "Completed" | "Needs Review" | "Open" }>;
};

export type Conversation = {
  id: string;
  customerName: string;
  channel: "Phone" | "SMS" | "Email" | "Web";
  status: "Needs Reply" | "Handled" | "Booked" | "Follow Up";
  summary: string;
  lastActivity: string;
};

export type Lead = {
  id: string;
  name: string;
  source: string;
  stage: "New" | "Qualified" | "Scheduled" | "Won" | "Lost";
  value: string;
  nextStep: string;
};

export type BusinessTask = {
  id: string;
  title: string;
  owner: string;
  due: string;
  priority: "Low" | "Normal" | "High";
  status: "Open" | "In Progress" | "Completed";
};

export type NotificationItem = {
  id: string;
  title: string;
  detail: string;
  tone: "info" | "warning" | "success";
  createdAt: string;
};

export type Subscription = {
  id: string;
  organizationId: string;
  locationId?: string;
  scope: "organization" | "location";
  planCode: string;
  status: "trialing" | "active" | "past_due" | "paused" | "cancelled" | "expired";
  entitlements: Record<string, unknown>;
};

export type BusinessAIProfileRevision = {
  id: string;
  businessAIProfileId: string;
  organizationId: string;
  locationId: string;
  versionNumber: number;
  status: "draft" | "in_review" | "approved" | "rejected" | "superseded";
  approvedBy?: string;
  approvedAt?: string;
};

export type IntegrationConnection = {
  id: string;
  organizationId?: string;
  locationId?: string;
  providerKey: string;
  displayName: string;
  purpose: string;
  connectionStatus: "connected" | "not_connected" | "warning" | "error";
  healthStatus: "healthy" | "degraded" | "warning" | "error" | "unknown";
  lastSyncAt?: string;
  lastTestAt?: string;
};

export type AuditLog = {
  id: string;
  organizationId?: string;
  locationId?: string;
  actorUserId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type SupportTicket = {
  id: string;
  organizationId?: string;
  locationId?: string;
  subject: string;
  description: string;
  status: "open" | "in_progress" | "waiting_on_customer" | "resolved" | "closed";
  priority: "low" | "normal" | "high" | "critical";
};

export type ReliabilityEvent = {
  id: string;
  organizationId?: string;
  locationId?: string;
  eventType: string;
  severity: "info" | "low" | "medium" | "high" | "critical";
  status: "open" | "investigating" | "mitigated" | "resolved";
  summary: string;
};

export type FeatureFlag = {
  id: string;
  key: string;
  displayName: string;
  environment: "development" | "staging" | "production";
  enabled: boolean;
  organizationId?: string;
  locationId?: string;
};

export type ApiKeyRecord = {
  id: string;
  organizationId?: string;
  locationId?: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  status: "active" | "revoked" | "expired";
};

export type WebhookRecord = {
  id: string;
  organizationId?: string;
  locationId?: string;
  name: string;
  endpointUrl: string;
  eventTypes: string[];
  status: "active" | "paused" | "failing" | "disabled";
};
