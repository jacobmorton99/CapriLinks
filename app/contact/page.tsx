import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Mail, MessageSquare, Clock } from "lucide-react";
import { PublicPage } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "Contact — CapriLinks",
};

const contactOptions = [
  {
    icon: MessageSquare,
    title: "General Questions",
    body: "Questions about the platform, packages, or setup process.",
    action: "hello@caprilinks.com",
    href: "mailto:hello@caprilinks.com"
  },
  {
    icon: Mail,
    title: "Account and Billing",
    body: "Questions about your subscription, billing, or account access.",
    action: "support@caprilinks.com",
    href: "mailto:support@caprilinks.com"
  },
  {
    icon: Clock,
    title: "Privacy and Legal",
    body: "Privacy requests, CCPA inquiries, data deletion, and legal matters.",
    action: "privacy@caprilinks.com",
    href: "mailto:privacy@caprilinks.com"
  }
];

export default function ContactPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">Contact</p>
            <h1 className="mt-5 font-serif text-5xl font-semibold leading-[1.05] text-[#f4efe7]">
              We are here when you need us.
            </h1>
            <p className="mt-6 text-base leading-8 text-[#cfc6b8]">
              Reach out with questions about setup, your account, or the platform. Our team will route
              your message to the right person and follow up as soon as possible.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-5 md:grid-cols-3">
            {contactOptions.map(({ icon: Icon, title, body, action, href }) => (
              <div key={title} className="rounded-[28px] border border-[#2a2925] bg-gradient-to-b from-[#100f0d] to-[#0b0a08] p-8">
                <Icon className="h-7 w-7 text-[#c7a15d]" aria-hidden />
                <h2 className="mt-5 text-lg font-semibold text-[#f4efe7]">{title}</h2>
                <p className="mt-3 text-sm leading-6 text-[#b8afa2]">{body}</p>
                <a
                  href={href}
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#d8b46f] hover:text-[#c7a15d]"
                >
                  {action}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#c7a15d]/10 bg-[#080807]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">Ready to start?</p>
            <h2 className="mt-4 font-serif text-4xl font-semibold leading-tight text-[#f4efe7]">
              Set up your account and we will take it from there.
            </h2>
          </div>
          <div className="flex flex-col justify-center gap-4 sm:flex-row sm:items-center">
            <Link
              href="/packages"
              className="inline-flex h-14 items-center justify-center rounded-full border border-[#d8b46c] bg-[#d8b46c] px-8 text-xs font-bold uppercase tracking-[0.18em] text-[#080705] transition hover:bg-[#efcf8a]"
            >
              Start Setup
              <ArrowRight className="ml-3 h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex h-14 items-center justify-center rounded-full border border-[#5b503d] px-8 text-xs font-bold uppercase tracking-[0.18em] text-[#f7f1e7] transition hover:border-[#c7a15d]"
            >
              Compare Packages
            </Link>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
