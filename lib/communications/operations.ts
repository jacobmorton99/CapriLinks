import "server-only";

import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

export type ConversationStatus = Database["public"]["Enums"]["conversation_status"];

async function getAuthenticatedClient() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Authentication required");
  return supabase;
}

export async function setConversationReadState(conversationId: string, isRead: boolean) {
  const supabase = await getAuthenticatedClient();
  const { data, error } = await supabase.rpc("set_conversation_read_state", {
    target_conversation_id: conversationId,
    target_is_read: isRead
  });
  if (error) throw error;
  return data;
}

export async function transitionConversationStatus(conversationId: string, status: ConversationStatus) {
  const supabase = await getAuthenticatedClient();
  const { data, error } = await supabase.rpc("transition_conversation_status", {
    target_conversation_id: conversationId,
    target_status: status
  });
  if (error) throw error;
  return data;
}

export async function assignConversation(conversationId: string, userId: string, reason?: string) {
  const supabase = await getAuthenticatedClient();
  const { data, error } = await supabase.rpc("assign_conversation", {
    target_conversation_id: conversationId,
    target_user_id: userId,
    assignment_reason: reason?.trim() || undefined
  });
  if (error) throw error;
  return data;
}
