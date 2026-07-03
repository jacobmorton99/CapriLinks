"use client";

import { useActionState } from "react";

import { runAiFrontDeskTestAction, aiFrontDeskTestActionInitialState } from "@/app/actions/admin-ai-front-desk";

const inputClass = "w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 shadow-sm focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500";

const SAMPLE_QUESTIONS = [
  "What are your hours?",
  "Do you offer emergency repairs?",
  "What is your refund policy?",
  "Can I speak to a manager?",
  "What areas do you service?"
];

interface LocationOption {
  locationId: string;
  locationName: string;
  organizationName: string;
}

export function AdminAiFrontDeskTestForm({
  locations,
  defaultLocationId
}: {
  locations: LocationOption[];
  defaultLocationId?: string;
}) {
  const [state, action, pending] = useActionState(runAiFrontDeskTestAction, aiFrontDeskTestActionInitialState);

  return (
    <div className="space-y-6">
      <form action={action} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="test-location">Location</label>
          <select id="test-location" name="location_id" required defaultValue={defaultLocationId ?? ""} className={inputClass}>
            <option value="" disabled>Select a location…</option>
            {locations.map((location) => (
              <option key={location.locationId} value={location.locationId}>
                {location.organizationName} — {location.locationName}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="test-question">Sample question</label>
          <textarea id="test-question" name="question" rows={2} required className={inputClass} placeholder="What are your hours?" />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SAMPLE_QUESTIONS.map((sample) => (
              <span key={sample} className="rounded-full border border-slate-200 px-2 py-0.5 text-xs text-slate-500">
                {sample}
              </span>
            ))}
          </div>
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-cyan-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-cyan-700 disabled:opacity-50"
          >
            {pending ? "Running…" : "Run test question"}
          </button>
        </div>
      </form>

      {state.message && (
        <p className={`text-sm ${state.error ? "text-red-600" : "text-emerald-600"}`}>{state.message}</p>
      )}

      {state.result && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="text-xs font-medium text-slate-500">Question</p>
            <p className="mt-1 text-sm text-slate-900">{state.result.question}</p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Answer</p>
            <p className="mt-1 text-sm text-slate-900">{state.result.answer}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-medium text-slate-500">Confidence</p>
              <p className={`mt-1 text-2xl font-semibold ${state.result.confidence >= 70 ? "text-emerald-600" : state.result.confidence >= 40 ? "text-amber-600" : "text-red-600"}`}>
                {state.result.confidence}%
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Escalation</p>
              <p className={`mt-1 text-sm font-medium ${state.result.escalate ? "text-amber-700" : "text-emerald-700"}`}>
                {state.result.escalate ? "Escalated" : "Not escalated"}
              </p>
              {state.result.escalationReasons.length > 0 && (
                <p className="mt-0.5 text-xs text-slate-500">{state.result.escalationReasons.join(", ")}</p>
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Fallback</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{state.result.fallbackCategory ?? "None — answered directly"}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Knowledge sources used</p>
            {state.result.sourcesUsed.length === 0 ? (
              <p className="mt-1 text-sm text-amber-700">No knowledge source was found for this question.</p>
            ) : (
              <div className="mt-1 space-y-1">
                {state.result.sourcesUsed.map((source) => (
                  <p key={source.sourceType} className="text-sm text-slate-700">
                    {source.title} — <span className="text-slate-500">{source.health}</span>
                    {(source.health === "stale" || source.health === "missing") && (
                      <span className="ml-1 font-medium text-amber-600">⚠ needs attention</span>
                    )}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-md border border-slate-100 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Provider</p>
            <p className="mt-1 text-sm text-slate-700">
              <span className="font-medium">{state.result.providerName}</span>
              {state.result.providerName === "noop" ? (
                " — safe mode, no live AI configured"
              ) : state.result.providerInvoked ? (
                state.result.providerError ? " — live call failed, used the safe fallback answer" : " — live call used to phrase this answer"
              ) : (
                " — configured, not called (fallback/escalation path never reaches a live model)"
              )}
            </p>
            {state.result.providerError && (
              <p className="mt-1 text-xs text-amber-700">{state.result.providerError}</p>
            )}
          </div>

          <p className="text-xs text-slate-400">
            Matched type: {state.result.matchedSourceType ?? "none"}
          </p>
        </div>
      )}
    </div>
  );
}
