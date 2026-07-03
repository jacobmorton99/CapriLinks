"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getAccessibleWorkspaces, WORKSPACE_COOKIE } from "@/lib/workspace";

export async function selectWorkspaceAction(formData: FormData) {
  const locationId = String(formData.get("location_id") ?? "");
  const workspaces = await getAccessibleWorkspaces();
  if (!workspaces.some((workspace) => workspace.locationId === locationId)) {
    throw new Error("Workspace access denied");
  }

  const cookieStore = await cookies();
  cookieStore.set(WORKSPACE_COOKIE, locationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 90
  });
  redirect("/business-ai-profile");
}
