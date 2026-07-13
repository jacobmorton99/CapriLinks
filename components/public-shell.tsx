import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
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
      <summary className="flex h-10 cursor-pointer list-none items-center gap-1 px-3 text-[12px] font-semibold text-[#e8e0d2] transition hover:text-[#c7a15d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b46f] motion-reduce:transition-none">
        {label}
        <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="invisible absolute left-0 top-10 z-40 w-80 border border-[#c7a15d]/20 bg-[#080807] p-2 opacity-0 shadow-2xl shadow-black/50 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 group-open:visible group-open:opacity-100 motion-reduce:transition-none">
        {items.map((item) => (
          <Link key={item.href} href={item.href} className="block p-3 transition hover:bg-[#c7a15d]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d8b46f] motion-reduce:transition-none">
            <span className="text-sm font-semibold text-[#f4efe7]">{item.title}</span>
            <span className="mt-1 block text-xs leading-5 text-[#b8afa2]">{item.description}</span>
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
      <header className="sticky top-0 z-40 border-b border-[#c7a15d]/10 bg-[#050505]/95 text-[#f4efe7] backdrop-blur">
      <div className="mx-auto flex h-[88px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <BrandLogo size="lg" className="gap-4" textClassName="text-2xl sm:text-3xl" />
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-2 lg:flex">
          <Link className="px-3 py-2 text-[12px] font-semibold text-[#e8e0d2] transition hover:text-[#c7a15d]" href="/how-it-works">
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
          <Link className="px-3 py-2 text-[12px] font-semibold text-[#e8e0d2] transition hover:text-[#c7a15d]" href="/packages">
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
          <Link className="px-3 py-2 text-[12px] font-semibold text-[#e8e0d2] transition hover:text-[#c7a15d]" href="/about">
            About
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden text-[11px] font-semibold uppercase tracking-[0.14em] text-[#b8afa2] hover:bg-[#c7a15d]/10 hover:text-[#f4efe7] sm:inline-flex">
            <Link href="/login">Member Login</Link>
          </Button>
          <Button asChild size="sm" className="border border-[#c7a15d] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d8b46f] hover:bg-[#c7a15d] hover:text-[#050505]">
            <Link href="/packages">
              Start Setup
            </Link>
          </Button>
        </div>
      </div>
      <nav aria-label="Primary mobile" className="grid grid-cols-3 gap-2 border-t border-[#c7a15d]/10 px-3 py-2 sm:flex sm:flex-wrap lg:hidden">
        {[
          ["How It Works", "/how-it-works"],
          ["Solutions", "/solutions"],
          ["Industries", "/industries"],
          ["Packages", "/packages"],
          ["Resources", "/resources"],
          ["About", "/about"]
        ].map(([label, href]) => (
          <Link key={href} href={href} className="px-3 py-2 text-center text-xs font-semibold text-[#d8d0c2] hover:text-[#c7a15d] sm:text-left">
            {label}
          </Link>
        ))}
      </nav>
      </header>
    </>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-[#c7a15d]/10 bg-[#050505] text-[#f4efe7]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <div className="flex items-center">
            <BrandLogo size="sm" textClassName="text-base" />
          </div>
          <p className="mt-3 max-w-md text-sm leading-6 text-[#b8afa2]">
            Approved AI roles for customer communication and scoped follow-through, configured around how service businesses work.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-[#f4efe7]">Public Pages</p>
          <div className="mt-3 space-y-2 text-sm">
            <Link className="block text-[#b8afa2] hover:text-[#c7a15d]" href="/solutions">Solutions</Link>
            <Link className="block text-[#b8afa2] hover:text-[#c7a15d]" href="/packages">Packages</Link>
            <Link className="block text-[#b8afa2] hover:text-[#c7a15d]" href="/pricing">Pricing</Link>
            <Link className="block text-[#b8afa2] hover:text-[#c7a15d]" href="/how-it-works">How It Works</Link>
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold text-[#f4efe7]">Account</p>
          <div className="mt-3 space-y-2 text-sm">
            <Link className="block text-[#b8afa2] hover:text-[#c7a15d]" href="/packages">Start Setup</Link>
            <Link className="block text-[#b8afa2] hover:text-[#c7a15d]" href="/login">Login</Link>
            <Link className="block text-[#b8afa2] hover:text-[#c7a15d]" href="/contact">Contact</Link>
            <Link className="block text-xs text-[#8f8578] hover:text-[#b8afa2]" href="/admin/login">Admin</Link>
          </div>
        </div>
      </div>
      {/* Legal row */}
      <div className="border-t border-[#c7a15d]/8 px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#8f8578]">&copy; 2026 CapriLinks. All rights reserved.</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-1.5" aria-label="Legal">
            {[
              ["Privacy Policy", "/privacy"],
              ["Terms of Service", "/terms"],
              ["Cookie Policy", "/cookies"],
              ["Your Privacy Choices", "/privacy-choices"],
            ].map(([label, href]) => (
              <Link key={href} href={href} className="text-xs text-[#8f8578] hover:text-[#b8afa2]">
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
    <div className="public-site min-h-screen bg-[#050505] text-[#f4efe7]">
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
    <section className="border-t border-[#c7a15d]/10 bg-[#080807] text-[#f4efe7]">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:px-8">
        <div>
          <h2 className="max-w-2xl font-serif text-3xl font-semibold leading-tight tracking-normal md:text-4xl">{title}</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#b8afa2]">{description}</p>
        </div>
        <Button asChild className="border border-[#d8b46f] bg-[#d8b46f] px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
          <Link href="/packages">
            Start Setup
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </div>
    </section>
  );
}
