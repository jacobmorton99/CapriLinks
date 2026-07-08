"use client";

import { useActionState } from "react";

import {
  provisionCommunicationEndpointAction,
  updateCommunicationEndpointStatusAction,
  sendTestInboundMessageAction
} from "@/app/actions/admin-communications";
import { adminCommunicationActionInitialState } from "@/app/actions/admin-communication-types";

const inputClass = "w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 shadow-sm focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500";
const ENDPOINT_STATUSES = ["provisioning", "active", "paused", "disabled"] as const;

// ─── PROVISION ENDPOINT ────────────────────────────────────────────────────────

interface ProvisioningCandidate {
  locationId: string;
  locationName: string;
  organizationName: string;
}

export function ProvisionEndpointForm({ candidates }: { candidates: ProvisioningCandidate[] }) {
  const [state, action, pending] = useActionState(provisionCommunicationEndpointAction, adminCommunicationActionInitialState);

  if (candidates.length === 0) {
    return <p className="text-sm text-slate-500">Every entitled location already has a communication endpoint.</p>;
  }

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="provision-location">Location</label>
        <select id="provision-location" name="location_id" required defaultValue="" className={inputClass}>
          <option value="" disabled>Select a location…</option>
          {candidates.map((candidate) => (
            <option key={candidate.locationId} value={candidate.locationId}>
              {candidate.organizationName} — {candidate.locationName}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="provision-address">Number (E.164)</label>
        <input id="provision-address" name="address" placeholder="+15555550100" required className={inputClass} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="provision-channel">Channel</label>
        <select id="provision-channel" name="channel" defaultValue="sms" className={inputClass}>
          <option value="sms">SMS — text conversations</option>
          <option value="phone">Phone — missed-call detection (pair with an SMS endpoint on the same number)</option>
        </select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="provision-mode">Mode</label>
        <select id="provision-mode" name="mode" defaultValue="manual" className={inputClass}>
          <option value="manual">Manual / Noop — no live SMS, safe for pilot</option>
          <option value="test_allowlist">Test / Internal — allowlisted numbers only</option>
        </select>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="provision-provider">Provider key</label>
        <input id="provision-provider" name="provider_key" defaultValue="manual" required className={inputClass} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="provision-account">Provider account reference</label>
        <input id="provision-account" name="account_reference" placeholder="e.g. pilot-internal-1" required className={inputClass} />
      </div>
      <div className="sm:col-span-2">
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="provision-display">Display name (optional)</label>
        <input id="provision-display" name="display_name" className={inputClass} />
      </div>
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="rounded-md bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan-700 disabled:opacity-50">
          {pending ? "Provisioning…" : "Provision endpoint"}
        </button>
      </div>
      {state.message && (
        <p className={`text-xs sm:col-span-2 ${state.error ? "text-red-600" : "text-emerald-600"}`}>{state.message}</p>
      )}
    </form>
  );
}

// ─── ENDPOINT STATUS ────────────────────────────────────────────────────────────

export function EndpointStatusForm({ endpointId, currentStatus }: { endpointId: string; currentStatus: string }) {
  const [state, action, pending] = useActionState(updateCommunicationEndpointStatusAction, adminCommunicationActionInitialState);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="endpoint_id" value={endpointId} />
      <select name="status" defaultValue={currentStatus} className={`${inputClass} w-auto`}>
        {ENDPOINT_STATUSES.map((status) => (
          <option key={status} value={status}>{status}</option>
        ))}
      </select>
      <button type="submit" disabled={pending} className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
        {pending ? "Saving…" : "Update"}
      </button>
      {state.message && <span className={`text-xs ${state.error ? "text-red-600" : "text-emerald-600"}`}>{state.message}</span>}
    </form>
  );
}

// ─── SEND TEST INBOUND MESSAGE ──────────────────────────────────────────────────

export function SendTestInboundMessageForm({ locationId }: { locationId: string }) {
  const [state, action, pending] = useActionState(sendTestInboundMessageAction, adminCommunicationActionInitialState);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="location_id" value={locationId} />
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="test-from">Test sender number (E.164)</label>
        <input id="test-from" name="from_address" placeholder="+15555550199" required className={inputClass} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="test-body">Message body</label>
        <textarea id="test-body" name="body" rows={2} required className={inputClass} placeholder="Hi, I'd like to book an appointment." />
      </div>
      <button type="submit" disabled={pending} className="rounded-md bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan-700 disabled:opacity-50">
        {pending ? "Sending…" : "Send test inbound message"}
      </button>
      {state.message && <p className={`text-xs ${state.error ? "text-red-600" : "text-emerald-600"}`}>{state.message}</p>}
      <p className="text-xs text-slate-400">Simulates a real inbound SMS through the same pipeline as Twilio webhooks. No live SMS is sent or received.</p>
    </form>
  );
}
