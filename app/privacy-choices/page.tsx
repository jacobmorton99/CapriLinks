import type { Metadata } from "next";
import { PublicPage } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "Your Privacy Choices — CapriLinks",
  robots: { index: false, follow: false }
};

const rights = [
  {
    title: "Right to Know",
    body: "You have the right to request information about the personal data we collect about you, where it came from, how we use it, and whether we share it with third parties."
  },
  {
    title: "Right to Delete",
    body: "You have the right to request deletion of personal information we have collected about you, subject to certain exceptions (such as data we are required to retain by law)."
  },
  {
    title: "Right to Correct",
    body: "You have the right to request correction of inaccurate personal information we hold about you."
  },
  {
    title: "Right to Opt Out of Sale or Sharing",
    body: "We do not sell your personal information in the traditional sense. If we share data with third parties in ways that qualify as 'sharing' under California law (such as with analytics providers), you may opt out using the contact information below."
  },
  {
    title: "Right to Limit Use of Sensitive Data",
    body: "You have the right to limit our use of sensitive personal information to what is necessary to provide the service."
  },
  {
    title: "Right to Non-Discrimination",
    body: "We will not discriminate against you for exercising any of these rights. Exercising your rights will not affect your access to the platform."
  }
];

export default function PrivacyChoicesPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Legal</p>
          <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] text-[#f4efe7]">
            Your Privacy Choices
          </h1>
          <p className="mt-4 text-sm text-[#b8afa2]">
            Information for California residents under CCPA/CPRA. Effective date: pending legal review.
          </p>
        </div>
      </section>

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">

          {/* Draft notice */}
          <div className="mb-10 border border-amber-300/60 bg-amber-50 px-5 py-4">
            <p className="text-sm font-semibold text-amber-800">Draft — Not Final Legal Documentation</p>
            <p className="mt-1 text-sm text-amber-700">
              This page is a structural placeholder for CCPA/CPRA compliance. Final language, opt-out
              mechanisms, and verification procedures should be established with qualified legal counsel
              and a compliance service before public launch.
            </p>
          </div>

          <div>
            <h2 className="font-serif text-3xl font-semibold">California Consumer Rights</h2>
            <p className="mt-4 text-sm leading-7 text-[#a29f98]">
              If you are a California resident, the California Consumer Privacy Act (CCPA) and California
              Privacy Rights Act (CPRA) give you specific rights regarding your personal information.
              We are committed to honoring those rights.
            </p>
          </div>

          <div className="mt-10 grid gap-px border border-[#2a2925] bg-[#2a2925] md:grid-cols-2">
            {rights.map((right) => (
              <div key={right.title} className="bg-[#0b0a08] p-6">
                <h3 className="text-base font-semibold text-[#f4efe7]">{right.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#b8afa2]">{right.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 border-t border-[#d7cbbb] pt-8">
            <h2 className="font-serif text-2xl font-semibold">How to Submit a Request</h2>
            <p className="mt-4 text-sm leading-7 text-[#a29f98]">
              To exercise any of the rights described above, contact us at:{" "}
              <a href="mailto:privacy@caprilinks.com" className="font-medium text-[#c7a15d] hover:text-[#b58d45] underline underline-offset-2">
                privacy@caprilinks.com
              </a>
              . We will verify your identity before processing your request and respond within the
              timeframe required by applicable law (typically 45 days, with a possible 45-day extension).
            </p>
            <p className="mt-4 text-sm leading-7 text-[#a29f98]">
              You may also designate an authorized agent to submit requests on your behalf. We will
              require written proof of that authorization.
            </p>
          </div>

          <div className="mt-10 border-t border-[#d7cbbb] pt-8">
            <h2 className="font-serif text-2xl font-semibold">Do Not Sell or Share My Personal Information</h2>
            <p className="mt-4 text-sm leading-7 text-[#a29f98]">
              We do not sell your personal information. To opt out of any data sharing that qualifies
              as &quot;sharing&quot; under CCPA/CPRA, email us at{" "}
              <a href="mailto:privacy@caprilinks.com" className="font-medium text-[#c7a15d] hover:text-[#b58d45] underline underline-offset-2">
                privacy@caprilinks.com
              </a>{" "}
              with the subject line &quot;Do Not Share My Information.&quot;
            </p>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
