import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronDown, Menu } from "lucide-react";

import { CapriLinksLogo } from "@/components/caprilinks-logo";
import { Button } from "@/components/ui/button";
import { industryItems, resourceItems, solutionItems } from "@/lib/site-data";

function Dropdown({
  label,
  items
}: {
  label: string;
  items: Array<{ title: string; href: string; description: string }>;
}) {
  return (
    <details className="group relative">
      <summary className="flex h-10 cursor-pointer list-none items-center gap-1 px-3 text-[0.72rem] font-medium text-[#ccc9c2] transition hover:text-[#f5f5f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d] motion-reduce:transition-none">
        {label}
        <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="invisible absolute left-0 top-10 z-40 w-80 rounded-2xl border border-[#35312c] bg-[#0d0d0d] p-2 opacity-0 shadow-2xl shadow-black/60 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 group-open:visible group-open:opacity-100 motion-reduce:transition-none">
        {items.map((item) => (
          <Link key={item.href} href={item.href} className="block rounded-xl p-3 transition hover:bg-[#d8b15d]/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#efd18d] motion-reduce:transition-none">
            <span className="text-sm font-semibold text-[#f5f5f1]">{item.title}</span>
            <span className="mt-1 block text-xs leading-5 text-[#a29f98]">{item.description}</span>
          </Link>
        ))}
      </div>
    </details>
  );
}

export function PublicNav() {
  return (
    <>
      <a
        href="#main-content"
        className="fixed left-4 top-3 z-[100] -translate-y-24 bg-[#f4efe7] px-4 py-2 text-sm font-semibold text-[#080705] transition-transform focus:translate-y-0 focus:outline-none focus:ring-2 focus:ring-[#d8b46f] motion-reduce:transition-none"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#060606]/90 text-[#f5f5f1] backdrop-blur-xl">
      <div className="mx-auto grid min-h-20 max-w-[1560px] grid-cols-[1fr_auto] items-center gap-4 px-4 sm:px-6 lg:grid-cols-[1fr_auto_1fr] lg:px-9">
        <Link href="/" className="justify-self-start rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]">
          <span className="hidden xl:inline-flex">
            <CapriLinksLogo variant="horizontal" tone="gold" showTagline size="md" />
          </span>
          <span className="inline-flex xl:hidden">
            <CapriLinksLogo variant="horizontal" tone="gold" size="sm" />
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          <Link className="px-3 py-2 text-[0.72rem] font-medium text-[#ccc9c2] transition hover:text-[#f5f5f1]" href="/how-it-works">
            How It Works
          </Link>
          <Dropdown
            label="Solutions"
            items={solutionItems.map((item) => ({
              title: item.title,
              href: `/solutions/${item.slug}`,
              description: item.description
            }))}
          />
          <Dropdown
            label="Industries"
            items={industryItems.map((item) => ({
              title: item.title,
              href: `/industries/${item.slug}`,
              description: item.description
            }))}
          />
          <Link className="px-3 py-2 text-[0.72rem] font-medium text-[#ccc9c2] transition hover:text-[#f5f5f1]" href="/packages">
            Packages
          </Link>
          <Dropdown
            label="Resources"
            items={resourceItems.map((item) => ({
              title: item.title,
              href: `/resources/${item.slug}`,
              description: item.description
            }))}
          />
          <Link className="px-3 py-2 text-[0.72rem] font-medium text-[#ccc9c2] transition hover:text-[#f5f5f1]" href="/about">
            About
          </Link>
        </nav>
        <div className="flex items-center gap-2 justify-self-end">
          <Button asChild variant="ghost" size="sm" className="hidden rounded-full px-4 text-[0.68rem] font-semibold text-[#a29f98] hover:bg-[#d8b15d]/10 hover:text-[#f5f5f1] sm:inline-flex">
            <Link href="/login">Member Login</Link>
          </Button>
          <Button asChild size="sm" className="hidden rounded-full border border-[#d8b15d] bg-[#d8b15d] px-5 text-[0.68rem] font-bold text-[#111111] hover:bg-[#efd18d] sm:inline-flex">
            <Link href="/packages">
              Start Setup
            </Link>
          </Button>
          <details className="group relative lg:hidden">
            <summary className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full border border-[#35312c] text-[#f5f5f1] hover:border-[#d8b15d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]" aria-label="Open navigation menu">
              <Menu className="h-4 w-4" aria-hidden />
            </summary>
            <div className="absolute right-0 top-12 z-50 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-[#35312c] bg-[#0d0d0d] p-3 shadow-2xl shadow-black/70">
              <nav aria-label="Primary mobile" className="grid gap-1">
                {[
                  ["How It Works", "/how-it-works"],
                  ["Solutions", "/solutions"],
                  ["Industries", "/industries"],
                  ["Packages", "/packages"],
                  ["Resources", "/resources"],
                  ["About", "/about"],
                  ["Member Login", "/login"]
                ].map(([label, href]) => (
                  <Link key={href} href={href} className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#ccc9c2] hover:bg-[#d8b15d]/[0.07] hover:text-[#f5f5f1]">
                    {label}
                  </Link>
                ))}
                <Link href="/packages" className="mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-[#d8b15d] px-5 text-xs font-bold text-[#111111] hover:bg-[#efd18d]">
                  Start Setup
                </Link>
              </nav>
            </div>
          </details>
        </div>
      </div>
      </header>
    </>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-[#232323] bg-[#060606] text-[#f5f5f1]">
      <div className="mx-auto grid max-w-[1560px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.7fr_1fr_1fr_1fr] lg:px-9">
        <div>
          <CapriLinksLogo variant="primary" tone="gold" showTagline size="lg" className="items-start text-left [&>span]:self-stretch" />
          <p className="mt-5 max-w-md text-sm leading-6 text-[#a29f98]">
            A connected workforce of AI Workers built around the communication and operational needs of real businesses.
          </p>
        </div>
        <div>
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-[#857c6d]">Solutions</p>
          <div className="mt-4 space-y-2.5 text-sm">
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/solutions/communication-hub">Customer access</Link>
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/solutions/ai-front-desk">Lead handling</Link>
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/solutions/ai-business-operations">Follow-through</Link>
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/solutions">Operations</Link>
          </div>
        </div>
        <div>
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-[#857c6d]">Product</p>
          <div className="mt-4 space-y-2.5 text-sm">
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/how-it-works">Worker system</Link>
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/packages">Plans</Link>
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/resources">Resources</Link>
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/support">Support</Link>
          </div>
        </div>
        <div>
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-[#857c6d]">Company</p>
          <div className="mt-4 space-y-2.5 text-sm">
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/about">About</Link>
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/contact">Contact</Link>
            <Link className="block text-[#c9c7c1] hover:text-[#d8b15d]" href="/login">Member login</Link>
            <Link className="block text-xs text-[#716d66] hover:text-[#a29f98]" href="/admin/login">Admin</Link>
          </div>
        </div>
      </div>
      {/* Legal row */}
      <div className="border-t border-[#232323] px-4 py-5 sm:px-6 lg:px-9">
        <div className="mx-auto flex max-w-[1560px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[0.64rem] text-[#716d66]">&copy; 2026 CapriLinks. All rights reserved.</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-1.5" aria-label="Legal">
            {[
              ["Privacy Policy", "/privacy"],
              ["Terms of Service", "/terms"],
              ["Cookie Policy", "/cookies"],
              ["Your Privacy Choices", "/privacy-choices"],
            ].map(([label, href]) => (
                <Link key={href} href={href} className="text-[0.64rem] text-[#716d66] hover:text-[#a29f98]">
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}

export function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className="public-site min-h-screen bg-[#060606] text-[#f5f5f1]">
      <PublicNav />
      <main id="main-content">{children}</main>
      <PublicFooter />
    </div>
  );
}

export function CTASection({
  title = "Ready to keep customer work organized?",
  description = "Start with a setup request. We review your business, configure alerts and handoffs, and guide activation before customers rely on it."
}: {
  title?: string;
  description?: string;
}) {
  return (
    <section className="border-t border-[#232323] bg-[#090909] text-[#f5f5f1]">
      <div className="mx-auto flex max-w-[1560px] flex-col justify-between gap-6 px-4 py-20 sm:px-6 lg:flex-row lg:items-center lg:px-9">
        <div>
          <h2 className="max-w-3xl text-4xl font-medium leading-[0.98] tracking-[-0.05em] md:text-6xl">{title}</h2>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-[#a29f98]">{description}</p>
        </div>
        <Button asChild className="rounded-full border border-[#d8b15d] bg-[#d8b15d] px-6 text-[0.7rem] font-bold text-[#111111] hover:bg-[#efd18d]">
          <Link href="/packages">
            Start Setup
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </div>
    </section>
  );
}
