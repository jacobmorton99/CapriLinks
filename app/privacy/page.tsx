import type { Metadata } from "next";
import { PublicPage } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "Privacy Policy — CapriLinks",
  robots: { index: false, follow: false }
};

const sections = [
  {
    title: "Information We Collect",
    body: "We collect information you provide directly when creating an account, completing your Business AI Profile, or contacting support. This includes your name, work email, business name, location details, services offered, and team information. We also collect usage data such as log files, feature interactions, and session data to operate and improve the platform."
  },
  {
    title: "How We Use Your Information",
    body: "We use collected information to provide and operate the service, communicate with you about your account and setup, send service-related notifications and alerts, improve platform reliability, and comply with legal obligations. We do not use your business profile content for any purpose other than operating your configured AI answering service."
  },
  {
    title: "AI and Automated Messaging",
    body: "CapriLinks uses AI to generate responses to customer inquiries on behalf of your business, based on your Business AI Profile. All AI responses are derived from content you have provided and reviewed. We do not use your business content to train general AI models. Customer communication data is handled according to your instructions and this policy."
  },
  {
    title: "SMS and Customer Communications",
    body: "Our platform facilitates SMS and other automated communications on behalf of your business to your customers. You are responsible for ensuring that your customers have provided appropriate consent to receive these communications in compliance with applicable law, including the Telephone Consumer Protection Act (TCPA). We process this data as a service provider acting on your instructions."
  },
  {
    title: "Data Sharing and Third Parties",
    body: "We do not sell your personal information or your customers' personal information. We may share data with service providers who assist us in operating the platform (hosting, analytics, email delivery) under strict confidentiality agreements. We may disclose information when required by law or to protect our legal rights."
  },
  {
    title: "Data Retention",
    body: "We retain your account and business profile data for as long as your account is active or as needed to provide services. You may request deletion of your data by contacting us. Certain data may be retained for legal compliance, dispute resolution, and enforcement of agreements."
  },
  {
    title: "California Residents — Your Rights (CCPA/CPRA)",
    body: "If you are a California resident, you have the right to know what personal information we collect, request deletion of your personal information, opt out of the sale or sharing of your personal information (see Your Privacy Choices), and not be discriminated against for exercising these rights. To submit a request, contact us at the address below."
  },
  {
    title: "Security",
    body: "We implement industry-standard security measures including encryption in transit and at rest, access controls, and regular security reviews. No method of transmission over the internet is 100% secure. We will notify you of any breach affecting your data as required by applicable law."
  },
  {
    title: "Contact",
    body: "For privacy-related questions or to exercise your rights, contact us at: privacy@caprilinks.com. We will respond to verifiable requests within the timeframe required by applicable law."
  }
];

export default function PrivacyPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Legal</p>
          <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] text-[#f4efe7]">
            Privacy Policy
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
              This Privacy Policy is a structural placeholder and has not been reviewed by qualified legal counsel.
              Final language should be prepared in consultation with a compliance service or attorney familiar with
              CCPA/CPRA, TCPA, and applicable data protection law before public launch.
            </p>
          </div>

          <div className="space-y-10">
            {sections.map((section) => (
              <div key={section.title} className="border-t border-[#d7cbbb] pt-8 first:border-0 first:pt-0">
                <h2 className="font-serif text-2xl font-semibold text-[#100f0d]">{section.title}</h2>
                <p className="mt-4 text-sm leading-7 text-[#5d554b]">{section.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
