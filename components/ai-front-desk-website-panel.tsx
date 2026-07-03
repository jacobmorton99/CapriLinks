"use client";

import { useActionState } from "react";

import {
  submitWebsiteCrawlAction,
  websiteCrawlActionInitialState
} from "@/app/actions/ai-front-desk";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function WebsiteCrawlSubmitForm() {
  const [state, action, pending] = useActionState(
    submitWebsiteCrawlAction,
    websiteCrawlActionInitialState
  );
  return (
    <form action={action} className="space-y-3">
      <div className="flex gap-2">
        <Input
          name="website_url"
          type="url"
          placeholder="https://example.com"
          required
          className="max-w-sm"
          disabled={pending}
        />
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? "Submitting..." : "Submit for review"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Our team will crawl the site and review extracted pages before any content becomes AI knowledge.
      </p>
      <ActionNotice message={state.message} error={state.error} />
    </form>
  );
}
