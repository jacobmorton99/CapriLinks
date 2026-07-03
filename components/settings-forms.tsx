"use client";

import { useActionState } from "react";

import {
  updateOrganizationAction,
  updateLocationAction,
  settingsActionInitialState
} from "@/app/actions/settings";
import { ActionNotice } from "@/components/action-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Org = {
  name: string;
  legal_name: string | null;
  website_url: string | null;
};

type Location = {
  name: string;
  phone: string | null;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  country: string;
  timezone: string;
};

export function OrgSettingsForm({ org }: { org: Org }) {
  const [state, action, pending] = useActionState(updateOrganizationAction, settingsActionInitialState);
  return (
    <form action={action} className="space-y-4">
      <ActionNotice message={state.message} error={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="org-name">
            Organization name <span className="text-red-600">*</span>
          </label>
          <Input id="org-name" name="org_name" defaultValue={org.name} required />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="org-legal">Legal name</label>
          <Input id="org-legal" name="legal_name" defaultValue={org.legal_name ?? ""} placeholder="Leave blank to clear" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="org-website">Website URL</label>
          <Input id="org-website" name="website_url" type="url" defaultValue={org.website_url ?? ""} placeholder="https://example.com" />
        </div>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving..." : "Save organization"}
      </Button>
    </form>
  );
}

export function LocationSettingsForm({ location }: { location: Location }) {
  const [state, action, pending] = useActionState(updateLocationAction, settingsActionInitialState);
  return (
    <form action={action} className="space-y-4">
      <ActionNotice message={state.message} error={state.error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="loc-name">
            Location name <span className="text-red-600">*</span>
          </label>
          <Input id="loc-name" name="loc_name" defaultValue={location.name} required />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="loc-phone">Phone</label>
          <Input id="loc-phone" name="phone" type="tel" defaultValue={location.phone ?? ""} placeholder="Leave blank to clear" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="loc-timezone">Timezone</label>
          <Input id="loc-timezone" name="timezone" defaultValue={location.timezone} placeholder="America/New_York" />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="loc-addr1">Address line 1</label>
          <Input id="loc-addr1" name="address_line_1" defaultValue={location.address_line_1 ?? ""} />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="loc-addr2">Address line 2</label>
          <Input id="loc-addr2" name="address_line_2" defaultValue={location.address_line_2 ?? ""} />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="loc-city">City</label>
          <Input id="loc-city" name="city" defaultValue={location.city ?? ""} />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="loc-region">State / Region</label>
          <Input id="loc-region" name="region" defaultValue={location.region ?? ""} />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="loc-postal">Postal code</label>
          <Input id="loc-postal" name="postal_code" defaultValue={location.postal_code ?? ""} />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="loc-country">Country</label>
          <Input id="loc-country" name="country" defaultValue={location.country} />
        </div>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving..." : "Save location"}
      </Button>
    </form>
  );
}
