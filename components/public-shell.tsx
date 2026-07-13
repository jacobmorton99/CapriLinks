import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Menu } from "lucide-react";

import { CapriLinksHorizontalLogo } from "@/components/brand/CapriLinksHorizontalLogo";
import { CapriLinksLogo } from "@/components/caprilinks-logo";
import { Button } from "@/components/ui/button";

export function PublicNav({ homepage = false }: { homepage?: boolean }) {
  const anchor = (id: string) => homepage ? `#${id}` : `/#${id}`;
  return (
    <>
      <a
        href="#main-content"
        className="fixed left-4 top-3 z-[100] -translate-y-24 bg-[#f4efe7] px-4 py-2 text-sm font-semibold text-[#080705] transition-transform focus:translate-y-0 focus:outline-none focus:ring-2 focus:ring-[#d8b46f] motion-reduce:transition-none"
      >
        Skip to main content
      </a>
      <header
        className={`sticky top-0 z-40 border-b border-white/[0.06] text-[#f5f5f1] ${
          homepage ? "bg-black" : "bg-[#060606]/[0.92] backdrop-blur-xl"
        }`}
      >
      <div className="mx-auto grid min-h-20 w-full max-w-[1632px] grid-cols-[1fr_auto] items-center gap-4 px-4 sm:px-6 lg:grid-cols-[1fr_auto_1fr] lg:gap-7 lg:px-9">
        <Link href="/" className="block w-full max-w-[220px] justify-self-start rounded-sm sm:max-w-[250px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]">
          {homepage ? (
            <CapriLinksHorizontalLogo presentation="navigation" />
          ) : (
            <CapriLinksLogo variant="horizontal" tone="gold" size="md" />
          )}
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
          <Link className="text-[0.78rem] font-medium text-[#aaa7a0] transition hover:text-[#f5f5f1]" href={anchor("solutions")}>Solutions</Link>
          <Link className="text-[0.78rem] font-medium text-[#aaa7a0] transition hover:text-[#f5f5f1]" href={anchor("profile")}>How it works</Link>
          <Link className="text-[0.78rem] font-medium text-[#aaa7a0] transition hover:text-[#f5f5f1]" href={anchor("deployment")}>Plans</Link>
          <Link className="text-[0.78rem] font-medium text-[#aaa7a0] transition hover:text-[#f5f5f1]" href="/contact">Contact</Link>
        </nav>
        <div className="flex items-center gap-2 justify-self-end">
          <Button asChild variant="ghost" className="hidden min-h-11 rounded-full border border-[#35312c] bg-transparent px-5 text-[0.75rem] font-semibold text-[#f5f5f1] hover:border-[#5a4a29] hover:bg-transparent sm:inline-flex">
            <Link href={anchor("deployment")}>View plans</Link>
          </Button>
          <Button asChild className="hidden min-h-11 rounded-full border border-[#d8b15d] bg-[#d8b15d] px-5 text-[0.75rem] font-bold text-[#111111] hover:bg-[#efd18d] sm:inline-flex">
            <Link href="/packages">
              Find your solution
            </Link>
          </Button>
          <details className="group relative lg:hidden">
            <summary className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full border border-[#35312c] text-[#f5f5f1] hover:border-[#d8b15d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]" aria-label="Open navigation menu">
              <Menu className="h-4 w-4" aria-hidden />
            </summary>
            <div className="absolute right-0 top-12 z-50 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-[#35312c] bg-[#0d0d0d] p-3 shadow-2xl shadow-black/70">
              <nav aria-label="Primary mobile" className="grid gap-1">
                {[
                  ["Solutions", anchor("solutions")],
                  ["How it works", anchor("profile")],
                  ["Plans", anchor("deployment")],
                  ["Contact", "/contact"],
                  ["Member Login", "/login"]
                ].map(([label, href]) => (
                  <Link key={href} href={href} className="rounded-xl px-3 py-2.5 text-sm font-medium text-[#ccc9c2] hover:bg-[#d8b15d]/[0.07] hover:text-[#f5f5f1]">
                    {label}
                  </Link>
                ))}
                <Link href="/packages" className="mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-[#d8b15d] px-5 text-xs font-bold text-[#111111] hover:bg-[#efd18d]">
                  Find your solution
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
      <div className="mx-auto grid w-full max-w-[1632px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.7fr_1fr_1fr_1fr] lg:px-9">
        <div>
          <CapriLinksLogo variant="horizontal" tone="gold" size="md" />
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
      <div className="border-t border-[#232323] py-5">
        <div className="mx-auto flex w-full max-w-[1632px] flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-9">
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
