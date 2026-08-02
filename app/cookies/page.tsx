import type { Metadata } from "next";
import { PublicPage } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "Cookie Policy — CapriLinks",
  robots: { index: false, follow: false }
};

/**
 * This list must describe only storage CapriLinks actually uses. It previously
 * documented a third-party analytics provider, preference cookies, language
 * settings, time-on-page tracking, and CDN cookies -- none of which exist in
 * the product. Verified against every document.cookie write, every
 * localStorage/sessionStorage key, and the funnel route's payload before this
 * revision. If storage behaviour changes, change this list in the same commit.
 */
const storageTypes = [
  {
    name: "Sign-in session",
    kind: "Cookies · required",
    purpose:
      "Keeps you signed in and protects your account and workspace. Set by our authentication provider once you sign in. Without these the platform cannot work, so they cannot be turned off.",
    examples: "Authentication session and refresh tokens"
  },
  {
    name: "Your package choice",
    kind: "Browser storage · kept until you clear it",
    purpose:
      "Remembers the package you selected so your choice survives moving between pages before you create an account.",
    examples: "Selected package"
  },
  {
    name: "Your setup answers",
    kind: "Browser storage · cleared when you close the tab",
    purpose:
      "Holds the answers you give in the guided setup so they are still there when you create your account. Cleared automatically when the tab closes.",
    examples: "Business name, category, service area, location count, channel and setup preferences"
  },
  {
    name: "Website measurement",
    kind: "Browser storage · cleared when you close the tab",
    purpose:
      "A first-party count of how our own public pages are used, so we can see where the buying journey breaks down. It uses a random identifier created in your browser that is not linked to you, is not shared with any third party, and is not used for advertising or tracking you across other websites.",
    examples: "A random session identifier, the page path, which package was viewed or selected"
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

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">

          {/* Draft notice */}
          <div className="mb-10 border border-amber-300/60 bg-amber-50 px-5 py-4">
            <p className="text-sm font-semibold text-amber-800">Draft — Not Final Legal Documentation</p>
            <p className="mt-1 text-sm text-amber-700">
              The inventory below reflects the storage CapriLinks actually uses today, verified against the
              code. What still requires qualified legal review before public launch is the consent question:
              whether our first-party website measurement requires opt-in consent, or qualifies for an
              audience-measurement exemption, in each jurisdiction we launch in — and whether a consent
              banner is therefore required. No exemption has been claimed or relied on here.
            </p>
          </div>

          <div className="border-t border-[#d7cbbb] pt-8">
            <h2 className="font-serif text-2xl font-semibold">What Are Cookies</h2>
            <p className="mt-4 text-sm leading-7 text-[#a29f98]">
              Cookies are small text files a website stores on your device. Browsers also provide two similar
              stores, local storage and session storage, which work the same way for the purposes of this policy.
              CapriLinks uses a deliberately small amount of all three: enough to keep you signed in, to carry
              your choices through setup, and to measure how our own public pages are used. Everything listed
              below is set by CapriLinks or our authentication provider. We do not use a third-party analytics
              service, advertising cookies, or cross-site tracking.
            </p>
          </div>

          <div className="mt-10">
            <h2 className="font-serif text-2xl font-semibold">What We Store</h2>
            <div className="mt-6 grid gap-px border border-[#2a2925] bg-[#2a2925]">
              {storageTypes.map((type) => (
                <div key={type.name} className="bg-[#0b0a08] p-6">
                  <h3 className="text-base font-semibold text-[#f4efe7]">{type.name}</h3>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#c7a15d]">{type.kind}</p>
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
            <p className="mt-4 text-sm leading-7 text-[#a29f98]">
              You can control cookies and clear browser storage through your browser settings. Blocking the
              sign-in cookies will prevent you from using the platform. Clearing browser storage will discard
              a package choice or setup answers you have not yet submitted. Closing the tab clears the setup
              answers and the measurement identifier automatically. For California residents, see our{" "}
              <a href="/privacy-choices" className="font-medium text-[#c7a15d] hover:text-[#b58d45] underline underline-offset-2">
                Your Privacy Choices
              </a>{" "}
              page for additional rights under the CCPA/CPRA.
            </p>
          </div>

          <div className="mt-10 border-t border-[#d7cbbb] pt-8">
            <h2 className="font-serif text-2xl font-semibold">Contact</h2>
            <p className="mt-4 text-sm leading-7 text-[#a29f98]">
              Questions about this Cookie Policy should be directed to: privacy@caprilinks.com.
            </p>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
