import { createClient } from "@/lib/supabase/server";

export async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  return user;
}

export async function getOrganizationsForCurrentUser() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organizations")
    .select("id,name,billing_email,created_at")
    .order("created_at", { ascending: true });

  if (error) {
    throw error;
  }

  return data;
}

export async function getLocationsForOrganization(organizationId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("locations")
    .select("id,organization_id,name,address_line_1,city,region,timezone,is_active")
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  if (error) {
    throw error;
  }

  return data;
}

export async function getLocationProfile(locationId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("business_ai_profiles")
    .select("*")
    .eq("location_id", locationId)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function getActivatedServices(locationId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("activated_services")
    .select("id,service_type,status,activated_at,settings")
    .eq("location_id", locationId)
    .order("service_type", { ascending: true });

  if (error) {
    throw error;
  }

  return data;
}

export async function createCustomerFoundation({
  organizationName,
  locationName,
  businessName
}: {
  organizationName: string;
  locationName: string;
  businessName: string;
}) {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("create_customer_foundation", {
    org_name: organizationName,
    location_name: locationName,
    business_name: businessName
  });

  if (error) {
    throw error;
  }

  return data ?? null;
}
