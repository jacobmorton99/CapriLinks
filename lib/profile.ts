import "server-only";

import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import { canEditProfile, getCurrentWorkspace } from "@/lib/workspace";
import type { Json } from "@/lib/supabase/database.types";
import type { Database } from "@/lib/supabase/database.types";
import {
  calculateProfileCompleteness,
  parseBusinessIdentity,
  parseFaqs,
  parseHours,
  parseKnowledgeSources,
  parsePolicies,
  parseServiceAreas,
  parseServices,
  parseStaff,
  type BusinessHour,
  type BusinessIdentity,
  type KnowledgeSource,
  type ProfileFaq,
  type ProfilePolicy,
  type ProfileService,
  type ServiceArea,
  type StaffMember
} from "@/lib/profile-schema";

export function friendlyRevisionStatus(status: string): string {
  if (status === "draft")      return "In Progress";
  if (status === "in_review")  return "Submitted for Review";
  if (status === "approved")   return "Approved";
  if (status === "rejected")   return "Needs Updates";
  if (status === "superseded") return "Superseded";
  return status.replaceAll("_", " ");
}

export type ProfileRevisionView = {
  id: string;
  versionNumber: number;
  status: "draft" | "in_review" | "approved" | "rejected" | "superseded";
  primaryGoal: string;
  greeting: string;
  businessIdentity: BusinessIdentity;
  hours: BusinessHour[];
  services: ProfileService[];
  serviceAreas: ServiceArea[];
  faqs: ProfileFaq[];
  policies: ProfilePolicy[];
  staffDirectory: StaffMember[];
  communicationRules: string[];
  escalationRules: string[];
  leadQualificationRules: string[];
  workflowRules: string[];
  schedulingRules: string[];
  crmRules: string[];
  knowledgeSources: KnowledgeSource[];
  changeSummary: string;
  rejectionReason: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
};

function stringList(value: Json): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function mapRevision(revision: Record<string, unknown>): ProfileRevisionView {
  return {
    id: String(revision.id),
    versionNumber: Number(revision.version_number),
    status: revision.status as ProfileRevisionView["status"],
    primaryGoal: String(revision.primary_goal ?? ""),
    greeting: String(revision.greeting ?? ""),
    businessIdentity: parseBusinessIdentity(revision.business_information as Json),
    hours: parseHours(revision.hours as Json),
    services: parseServices(revision.services as Json),
    serviceAreas: parseServiceAreas(revision.service_areas as Json),
    faqs: parseFaqs(revision.faqs as Json),
    policies: parsePolicies(revision.policies as Json),
    staffDirectory: parseStaff(revision.staff_directory as Json),
    communicationRules: stringList(revision.communication_rules as Json),
    escalationRules: stringList(revision.escalation_rules as Json),
    leadQualificationRules: stringList(revision.lead_qualification_rules as Json),
    workflowRules: stringList(revision.workflow_rules as Json),
    schedulingRules: stringList(revision.scheduling_rules as Json),
    crmRules: stringList(revision.crm_rules as Json),
    knowledgeSources: parseKnowledgeSources(revision.knowledge_sources as Json),
    changeSummary: String(revision.change_summary ?? ""),
    rejectionReason: revision.rejection_reason ? String(revision.rejection_reason) : null,
    submittedAt: revision.submitted_at ? String(revision.submitted_at) : null,
    reviewedAt: revision.reviewed_at ? String(revision.reviewed_at) : null
  };
}

export async function getCurrentProfileView() {
  const { current, workspaces } = await getCurrentWorkspace();
  const supabase = await createClient();
  const { data: profile, error: profileError } = await supabase
    .from("business_ai_profiles")
    .select("*")
    .eq("location_id", current.locationId)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile) {
    return { workspace: { current, workspaces }, profile: null, revision: null, activation: null, editable: canEditProfile(current.role), completeness: 0 };
  }

  const revisionId = profile.working_revision_id ?? profile.approved_revision_id ?? profile.current_revision_id;
  if (!revisionId) {
    return { workspace: { current, workspaces }, profile, revision: null, activation: null, editable: canEditProfile(current.role), completeness: 0 };
  }
  const { data: revision, error: revisionError } = await supabase
    .from("business_ai_profile_revisions")
    .select("*")
    .eq("id", revisionId)
    .single();
  if (revisionError) throw revisionError;

  const { data: activation, error: activationError } = await supabase
    .from("managed_activations")
    .select("id,status,go_live_at,profile_revision_id,active_profile_revision_id,target_subscription_id")
    .eq("business_ai_profile_id", profile.id)
    .maybeSingle();
  if (activationError) throw activationError;

  const mappedRevision = mapRevision(revision as unknown as Record<string, unknown>);
  return {
    workspace: { current, workspaces },
    profile,
    revision: mappedRevision,
    activation,
    editable: canEditProfile(current.role),
    completeness: calculateProfileCompleteness(mappedRevision)
  };
}

export async function getActiveRuntimeProfileRevision(
  locationId: string,
  suppliedClient?: SupabaseClient<Database>
) {
  const supabase = suppliedClient ?? await createClient();
  const { data, error } = await supabase.rpc("get_active_business_ai_profile_revision", { target_location_id: locationId });
  if (error) throw error;
  return data ? mapRevision(data as unknown as Record<string, unknown>) : null;
}

export async function getProfileReviewQueue() {
  const supabase = await createClient();
  const { data: revisions, error } = await supabase
    .from("business_ai_profile_revisions")
    .select("id,version_number,status,submitted_at,business_ai_profile_id,organization_id,location_id")
    .eq("status", "in_review")
    .order("submitted_at", { ascending: true });
  if (error) throw error;
  if (!revisions?.length) return [];

  const [profilesResult, organizationsResult, locationsResult] = await Promise.all([
    supabase.from("business_ai_profiles").select("id,business_name").in("id", revisions.map((revision) => revision.business_ai_profile_id)),
    supabase.from("organizations").select("id,name").in("id", revisions.map((revision) => revision.organization_id)),
    supabase.from("locations").select("id,name").in("id", revisions.map((revision) => revision.location_id))
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (organizationsResult.error) throw organizationsResult.error;
  if (locationsResult.error) throw locationsResult.error;
  const profiles = profilesResult.data;
  const organizations = organizationsResult.data;
  const locations = locationsResult.data;
  const profileNames = new Map((profiles ?? []).map((profile) => [profile.id, profile.business_name]));
  const organizationNames = new Map((organizations ?? []).map((organization) => [organization.id, organization.name]));
  const locationNames = new Map((locations ?? []).map((location) => [location.id, location.name]));
  return revisions.map((revision) => ({
    id: revision.id,
    versionNumber: revision.version_number,
    submittedAt: revision.submitted_at,
    businessName: profileNames.get(revision.business_ai_profile_id) ?? "Business AI Profile",
    organizationName: organizationNames.get(revision.organization_id) ?? "Organization",
    locationName: locationNames.get(revision.location_id) ?? "Location"
  }));
}

export async function getProfileReviewDetail(revisionId: string) {
  const supabase = await createClient();
  const { data: revision, error } = await supabase
    .from("business_ai_profile_revisions")
    .select("*")
    .eq("id", revisionId)
    .single();
  if (error || !revision) notFound();

  const [profileResult, organizationResult, locationResult, activationResult] = await Promise.all([
    supabase.from("business_ai_profiles").select("*").eq("id", revision.business_ai_profile_id).single(),
    supabase.from("organizations").select("id,name").eq("id", revision.organization_id).single(),
    supabase.from("locations").select("id,name").eq("id", revision.location_id).single(),
    supabase.from("managed_activations").select("*").eq("business_ai_profile_id", revision.business_ai_profile_id).maybeSingle()
  ]);
  if (profileResult.error) throw profileResult.error;
  if (organizationResult.error) throw organizationResult.error;
  if (locationResult.error) throw locationResult.error;
  if (activationResult.error) throw activationResult.error;

  const mappedRevision = mapRevision(revision as unknown as Record<string, unknown>);
  return {
    revision: mappedRevision,
    rawRevision: revision,
    profile: profileResult.data,
    organization: organizationResult.data,
    location: locationResult.data,
    activation: activationResult.data,
    completeness: calculateProfileCompleteness(mappedRevision)
  };
}
