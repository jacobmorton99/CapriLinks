import { AlertTriangle, ArrowRight, CheckCircle2, FileLock2, Send } from "lucide-react";
import Link from "next/link";

import { ActionNotice } from "@/components/action-notice";
import { CreateProfileForm } from "@/components/create-profile-form";
import { PortalPageHeader } from "@/components/portal-page-header";
import { ProfileEditor } from "@/components/profile-editor";
import { ProfileDraftForm } from "@/components/profile-draft-form";
import { ProfileReadOnly } from "@/components/profile-read-only";
import { StandardJourneyNav } from "@/components/standard-journey-nav";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { friendlyRevisionStatus, getCurrentProfileView } from "@/lib/profile";

const successMessages: Record<string, string> = {
  "profile-created": "Managed activation started. Add the essentials now and improve the profile when ready.",
  "draft-created":   "New draft created from the previous version.",
  submitted:         "Profile update submitted for managed review. Our team will take a look and reach out if anything is needed."
};

export default async function BusinessAIProfilePage({ searchParams }: { searchParams: Promise<{ success?: string }> }) {
  const { success } = await searchParams;
  const { profile, revision, activation, editable, completeness, workspace } = await getCurrentProfileView();

  // ─── No profile yet ──────────────────────────────────────────────────────
  if (!profile || !revision) {
    return (
      <>
        <PortalPageHeader
          title="Complete Your Business Setup"
          description="Stage 4 of 7: complete the reviewed Setup Brief that governs every included Worker's approved information, rules, routing, and boundaries."
        />
        <div className="page-shell-body">
          <ActionNotice message={success ? successMessages[success] : null} />
          <StandardJourneyNav active="profile" />
          <Card className="overflow-hidden">
            <div className="border-b border-[#c7a15d]/20 bg-[#0b0a08] px-5 py-6 text-[#f4efe7]">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#c7a15d]">Stage 4 of 7 · Complete Your Business Setup</p>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-tight">Start your Business AI Profile and Setup Brief</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[#cfc6b8]">
                Start with the essentials. This reviewed profile becomes the source of truth for every capability approved for this location.
              </p>
            </div>
            <CardHeader>
              <CardTitle>Teach the system how your business works</CardTitle>
              <CardDescription>
                {editable
                  ? "Add what you know now. You can save a draft, come back later, and submit updates for managed review."
                  : "An organization owner, admin, or manager must start this location's Business AI Profile."}
              </CardDescription>
            </CardHeader>
            {editable && (
              <CardContent className="space-y-4">
                <div className="grid gap-2 text-sm text-muted-foreground">
                  {[
                    "Your business hours and services",
                    "The customer requests you want captured",
                    "Who should be alerted and when",
                    "What should happen before activation"
                  ].map((item) => (
                    <p key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-dim" aria-hidden />
                      {item}
                    </p>
                  ))}
                </div>
                <CreateProfileForm defaultBusinessName={workspace.current.locationName} />
              </CardContent>
            )}
          </Card>
        </div>
      </>
    );
  }

  const isDraft    = revision.status === "draft";
  const isInReview = revision.status === "in_review";
  const statusLabel = friendlyRevisionStatus(revision.status);
  const activationLabel = activation?.status?.replaceAll("_", " ") ?? null;
  const isLive = activation?.status === "live";

  return (
    <>
        <PortalPageHeader
        title="Complete Your Business Setup"
        description="Stage 4 of 7: complete or improve the Setup Brief without bypassing review. Phone setup, Worker testing, and launch evidence continue in Managed Activation."
      />

      <div className="page-shell-body">
        <ActionNotice message={success ? successMessages[success] : null} />
        <StandardJourneyNav active="profile" />

        {/* ─── Dark profile overview hero ───────────────────────────────────── */}
        <div className="relative overflow-hidden rounded-xl border border-[#c7a15d]/25 bg-[#0b0a08] shadow-2xl shadow-black/15">
          <div className="absolute inset-y-0 right-0 hidden w-1/3 border-l border-[#c7a15d]/10 bg-[linear-gradient(135deg,rgba(216,180,111,0.12),transparent)] md:block" aria-hidden />

          <div className="relative z-10 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c7a15d]">Business AI Profile</p>
                <h2 className="mt-1.5 font-serif text-2xl font-semibold text-white">{profile.business_name || "Your Business"}</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Version {revision.versionNumber} · {isDraft ? "Working draft" : "Submitted revision"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge value={statusLabel} />
                {activationLabel && <StatusBadge value={activationLabel} />}
              </div>
            </div>

            {/* Stats row */}
            <div className="mt-5 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
              {/* Completeness */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Brief readiness</p>
                <div className="mt-2 flex items-end gap-2">
                  <p className="text-3xl font-semibold text-white">{completeness}<span className="text-lg text-slate-400">%</span></p>
                </div>
                <div className="mt-2 h-1 rounded-full bg-white/10">
                  <div
                    className="h-1 rounded-full bg-primary transition-all"
                    style={{ width: `${completeness}%` }}
                  />
                </div>
              </div>
              {/* Service status */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Service status</p>
                <p className={`mt-2 text-sm font-semibold capitalize ${isLive ? "text-primary" : "text-slate-300"}`}>
                  {activation?.status?.replaceAll("_", " ") ?? "Not yet activated"}
                </p>
                {activation?.go_live_at && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    Live since {new Date(activation.go_live_at).toLocaleDateString()}
                  </p>
                )}
                {!activation && (
                  <p className="mt-0.5 text-xs text-slate-500">Our team activates after review.</p>
                )}
              </div>
              {/* Next step */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Next step</p>
                {isDraft && editable && (
                  <p className="mt-2 text-sm text-slate-400">
                    Add business details below and submit profile updates when ready.
                  </p>
                )}
                {isInReview && (
                  <p className="mt-2 text-sm text-slate-400">
                    Our team is reviewing your Business AI Profile. We&apos;ll reach out if anything is needed.
                  </p>
                )}
                {revision.status === "approved" && !activation && (
                  <p className="mt-2 text-sm text-slate-400">
                    Profile approved - our team will contact you to confirm your activation date.
                  </p>
                )}
                {isLive && (
                  <p className="mt-2 text-sm font-medium text-primary">
                    Your service is live and handling customer contacts.
                  </p>
                )}
              </div>
            </div>

            {isDraft && editable && (
              <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3">
                <p className="text-xs text-slate-400">
                  <span className="font-semibold text-slate-300">After you submit:</span> Our team reviews your updates, tests affected configuration, and reaches out if anything changes the activation path.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* ─── In-review waiting notice ─────────────────────────────────────── */}
        {isInReview && (
          <div className="rounded-xl border border-primary/20 bg-card p-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Under Review</p>
            <p className="mt-2 font-semibold text-foreground">We received your profile update. Here&apos;s what happens next.</p>
            <div className="mt-5 space-y-4">
              {([
                { label: "Profile update received", done: true,  detail: "Your submission is in our review queue." },
                { label: "Review by our team", done: false, detail: "We check your services, hours, team contacts, and follow-up paths for accuracy and readiness." },
                { label: "Setup confirmation", done: false, detail: "We'll reach out to confirm a few details and run a final test before anything goes live." },
                { label: "Service activation", done: false, detail: "Customer answering and request capture begin once activation is approved." },
              ] as const).map((item) => (
                <div key={item.label} className="flex items-start gap-3">
                  <div className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 ${item.done ? "border-primary bg-primary" : "border-border bg-transparent"}`} aria-hidden />
                  <div>
                    <p className={`text-sm font-medium ${item.done ? "text-primary" : "text-foreground"}`}>{item.label}</p>
                    <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs text-primary">
              We&apos;ll contact you if the review needs clarification or changes the activation path.
            </p>
          </div>
        )}

        {/* ─── Approved notice ───────────────────────────────────────────────── */}
        {revision.status === "approved" && !activation && (
          <div className="flex gap-3 rounded-xl border border-primary/30 bg-primary/10 p-5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="font-semibold text-foreground">Your Business AI Profile has been approved</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Our team has reviewed your setup and it&apos;s ready for the activation path. We&apos;ll confirm your order or billing status, phone-routing steps, and required verification before anything goes live.
              </p>
            </div>
          </div>
        )}

        {/* ─── Rejection notice ──────────────────────────────────────────────── */}
        {revision.rejectionReason && (
          <div className="flex gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-foreground">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden />
            <div>
              <p className="font-semibold">Business AI Profile needs updates</p>
              <p className="mt-1 text-sm">{revision.rejectionReason}</p>
            </div>
          </div>
        )}

        {/* ─── View-only notice for staff ───────────────────────────────────── */}
        {!editable && (
          <div className="flex gap-3 rounded-xl border border-border bg-card p-4 text-muted-foreground">
            <FileLock2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            <p className="text-sm">Your staff role has view-only access to this Business AI Profile.</p>
          </div>
        )}

        {/* ─── Submitted / locked revision actions ──────────────────────────── */}
        {!isDraft && editable && (
          <Card>
            <CardHeader>
              <CardTitle>
                {isInReview ? "Business AI Profile is under review" : "Make changes to your Business AI Profile"}
              </CardTitle>
              <CardDescription>
                {isInReview
                  ? "This version has been submitted and is locked while our team reviews it. You can create a new draft if you need to make changes."
                  : "This version is locked. Create a new draft to make any updates."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <ProfileDraftForm revisionId={revision.id} versionNumber={revision.versionNumber} />
              {!isInReview && (
                <Button asChild variant="outline" size="sm">
                  <Link href="/activation">
                    <Send className="h-4 w-4" />
                    View activation status
                  </Link>
                </Button>
              )}
              {isInReview && (
                <Button asChild variant="outline" size="sm">
                  <Link href="/activation">
                    Check review status
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* ─── Profile content (editor or read-only) ────────────────────────── */}
        {isDraft && editable
          ? <ProfileEditor revision={revision} planCode={workspace.current.planCode} />
          : <ProfileReadOnly revision={revision} />}
      </div>
    </>
  );
}
