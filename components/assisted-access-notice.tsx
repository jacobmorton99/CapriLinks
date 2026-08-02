import Link from "next/link";

import { BrandLogo } from "@/components/brand-logo";

/**
 * Shown when a public self-service entry point is closed and access runs
 * through our team instead.
 *
 * Deliberately states no release state. This replaced a "Coming Soon" screen
 * that told visitors the portal was unfinished and to check back later —
 * customer-facing surfaces do not expose roadmap, build status, or future
 * availability. The access control itself is unchanged; only what the visitor
 * is told, and what they can do next, changed. Every action offered here must
 * be one that genuinely works today.
 */
export function AssistedAccessNotice({
  title,
  description,
  primaryAction,
  secondaryAction,
  showAdminLink = false
}: {
  title: string;
  description: string;
  primaryAction: { href: string; label: string };
  secondaryAction?: { href: string; label: string };
  showAdminLink?: boolean;
}) {
  return (
    <div className="brand-state-surface flex flex-col items-center justify-center px-6 text-center">
      <Link href="/" className="mb-8 flex items-center" aria-label="CapriLinks home">
        <BrandLogo variant="primary" size="lg" />
      </Link>
      <h1 className="max-w-lg font-serif text-3xl font-semibold leading-tight sm:text-4xl">{title}</h1>
      <p className="mt-4 max-w-md text-sm leading-6 text-[#b8afa2]">{description}</p>

      <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
        <Link
          href={primaryAction.href}
          className="inline-flex items-center rounded-cl-control bg-[#d8b46f] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] transition-colors hover:bg-[#c7a15d]"
        >
          {primaryAction.label}
        </Link>
        {secondaryAction ? (
          <Link
            href={secondaryAction.href}
            className="text-xs font-semibold uppercase tracking-[0.16em] text-[#d8b46f] hover:text-[#c7a15d]"
          >
            {secondaryAction.label}
          </Link>
        ) : null}
      </div>

      <Link
        href="/"
        className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-[#7d7469] hover:text-[#b8afa2]"
      >
        Back to homepage
      </Link>
      {showAdminLink && (
        <Link href="/admin/login" className="mt-3 text-xs text-[#5d554b] hover:text-[#b8afa2]">
          Platform admin? Sign in here
        </Link>
      )}
    </div>
  );
}
