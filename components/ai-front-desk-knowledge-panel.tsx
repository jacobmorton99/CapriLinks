"use client";

import { useActionState } from "react";

import { refreshKnowledgeSourcesAction, aiFrontDeskActionInitialState } from "@/app/actions/ai-front-desk";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";

export function RefreshKnowledgeButton() {
  const [state, action, pending] = useActionState(refreshKnowledgeSourcesAction, aiFrontDeskActionInitialState);
  return (
    <form action={action} className="space-y-2">
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? "Refreshing..." : "Refresh from Business AI Profile"}
      </Button>
      <ActionNotice message={state.message} error={state.error} />
    </form>
  );
}
