import type { Metadata } from "next";
import { PublicPage } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "Cookie Policy — CapriLinks",
  robots: { index: false, follow: false }
};

const cookieTypes = [
  {
    name: "Strictly Necessary",
    purpose: "Required for the platform to function. These include session authentication tokens, security cookies, and load balancing. They cannot be disabled.",
    examples: "Authentication session, CSRF protection, workspace context"
  },
  {
    name: "Functional",
    purpose: "Remember your preferences and settings to improve your experience across sessions.",
    examples: "Last selected location, UI preferences, language settings"
  },
  {
    name: "Analytics",
    purpose: "Help us understand how visitors interact with our public website so we can improve it. Data is aggregated and anonymized where possible.",
    examples: "Page views, navigation paths, time on page (via analytics provider)"
  },
  {
    name: "Third-Party Services",
    purpose: "Set by third-party services we use to operate the platform. These include our hosting provider, authentication infrastructure, and any integrated tools.",
    examples: "Supabase auth tokens, CDN performance cookies"
  }
];

export default function CookiesPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Legal</p>
          <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] text-[#f4efe7]">
            Cookie Policy
          </h1>
          <p className="mt-4 text-sm text-[#b8afa2]">Effective date: pending legal review</p>
        </div>
      </section>

      <section className="bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">

          {/* Draft notice */}
          <div className="mb-10 border border-amber-300/60 bg-amber-50 px-5 py-4">
            <p className="text-sm font-semibold text-amber-800">Draft — Not Final Legal Documentation</p>
            <p className="mt-1 text-sm text-amber-700">
              This Cookie Policy is a structural placeholder. Final language and a complete cookie inventory
              should be produced with a compliance tool (such as Termly or Iubenda) and reviewed by legal
              counsel before public launch, particularly if analytics or third-party tracking tools are active.
            </p>
          </div>

          <div className="border-t border-[#d7cbbb] pt-8">
            <h2 className="font-serif text-2xl font-semibold">What Are Cookies</h2>
            <p className="mt-4 text-sm leading-7 text-[#5d554b]">
              Cookies are small text files stored on your device by your browser when you visit a website.
              We use cookies and similar technologies to operate our platform securely, remember your preferences,
              and understand how our public website is used.
            </p>
          </div>

          <div className="mt-10">
            <h2 className="font-serif text-2xl font-semibold">Types of Cookies We Use</h2>
            <div className="mt-6 grid gap-px border border-[#2a2925] bg-[#2a2925]">
              {cookieTypes.map((type) => (
                <div key={type.name} className="bg-[#0b0a08] p-6">
                  <h3 className="text-base font-semibold text-[#f4efe7]">{type.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#b8afa2]">{type.purpose}</p>
                  <p className="mt-2 text-xs text-[#7d7469]">
                    <span className="font-semibold">Examples:</span> {type.examples}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-10 border-t border-[#d7cbbb] pt-8">
            <h2 className="font-serif text-2xl font-semibold">How to Control Cookies</h2>
            <p className="mt-4 text-sm leading-7 text-[#5d554b]">
              You can control cookies through your browser settings. Most browsers allow you to block or delete
              cookies. Note that disabling strictly necessary cookies will prevent you from using the platform.
              For California residents, see our{" "}
              <a href="/privacy-choices" className="font-medium text-[#9b7435] hover:text-[#b58d45] underline underline-offset-2">
                Your Privacy Choices
              </a>{" "}
              page for additional rights under the CCPA/CPRA.
            </p>
          </div>

          <div className="mt-10 border-t border-[#d7cbbb] pt-8">
            <h2 className="font-serif text-2xl font-semibold">Contact</h2>
            <p className="mt-4 text-sm leading-7 text-[#5d554b]">
              Questions about this Cookie Policy should be directed to: privacy@caprilinks.com.
            </p>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
