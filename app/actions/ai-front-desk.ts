"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";

export type WebsiteCrawlActionState = { message: string; error: boolean };
export const websiteCrawlActionInitialState: WebsiteCrawlActionState = { message: "", error: false };

// Owner/admin submits a website URL for crawling and human review. The RPC
// enforces change_settings capability and blocks duplicate active jobs. No
// website content reaches ai_knowledge_sources until an admin approves pages
// via the separate admin review workflow (review_crawl_page RPC).
export async function submitWebsiteCrawlAction(
  _previousState: WebsiteCrawlActionState,
  formData: FormData
): Promise<WebsiteCrawlActionState> {
  const websiteUrl = String(formData.get("website_url") ?? "").trim();
  if (!websiteUrl) return { message: "Website URL is required.", error: true };

  const { current: workspace } = await getCurrentWorkspace();
  const supabase = await createClient();

  const { error } = await supabase.rpc("submit_website_crawl", {
    target_location_id: workspace.locationId,
    website_url: websiteUrl
  });

  if (error) return { message: error.message, error: true };

  revalidatePath("/ai-front-desk");
  return {
    message: "Website submitted. Our team will review the crawled pages before any content becomes AI knowledge.",
    error: false
  };
}

export type AiFrontDeskActionState = { message: string; error: boolean };
export const aiFrontDeskActionInitialState: AiFrontDeskActionState = { message: "", error: false };

// Customer-triggered refresh: regenerates this workspace's AI knowledge
// sources from the location's currently approved Business AI Profile
// revision. Pure local recompute — no external calls, safe to expose to
// owners/admins (the RPC itself re-checks change_settings capability).
export async function refreshKnowledgeSourcesAction(
  _previousState: AiFrontDeskActionState,
  _formData: FormData
): Promise<AiFrontDeskActionState> {
  const { current: workspace } = await getCurrentWorkspace();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_ai_knowledge_sources", {
    target_location_id: workspace.locationId
  });
  if (error) return { message: error.message, error: true };

  const result = data as { status?: string } | null;
  if (result?.status === "no_approved_revision") {
    return { message: "No approved Business AI Profile revision yet — submit and approve a revision first.", error: true };
  }

  revalidatePath("/ai-front-desk");
  return { message: "Knowledge sources refreshed from your approved Business AI Profile.", error: false };
}
