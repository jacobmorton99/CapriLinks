import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  LockKeyhole,
  Phone,
  Shield,
  TrendingUp,
  UsersRound
} from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { PublicFooter } from "@/components/public-shell";

const featureItems = [
  {
    icon: Phone,
    title: "Capture Every Request",
    body: "Calls, texts, and form submissions are captured and organized."
  },
  {
    icon: Bell,
    title: "Alert the Right People",
    body: "Instant notifications help your team act before work gets missed."
  },
  {
    icon: UsersRound,
    title: "Organize and Assign",
    body: "Leads are sorted, assigned, and tracked from first contact to finish."
  },
  {
    icon: CheckCircle2,
    title: "Follow Up That Gets Results",
    body: "Every follow-up stays visible until the job is handled."
  }
];

const trustItems = [
  {
    icon: Shield,
    title: "Built for",
    detail: "Service Businesses"
  },
  {
    icon: LockKeyhole,
    title: "Managed",
    detail: "Setup"
  },
  {
    icon: UsersRound,
    title: "Human Support",
    detail: "When You Need It"
  },
  {
    icon: TrendingUp,
    title: "Clear Follow-Up",
    detail: "That Helps You Grow"
  },
  {
    icon: Check,
    title: "Setup. Activate.",
    detail: "We Guide You."
  }
];

const setupPoints = [
  "Your business details are reviewed before activation.",
  "Team alerts and handoffs are configured around how you work.",
  "Customer requests are captured before they slip through the cracks."
];

function GoldRule({ className = "" }: { className?: string }) {
  return <div className={`h-px w-12 bg-[#c7a15d] ${className}`} aria-hidden />;
}

function HomepageHeader() {
  const navItems = [
    ["How It Works", "/how-it-works"],
    ["Solutions", "/solutions"],
    ["Industries", "/industries"],
    ["Packages", "/packages"],
    ["Resources", "/resources"],
    ["About", "/about"]
  ];

  return (
    <header className="relative z-30 bg-[#050505] text-[#f7f1e7]">
      <div className="mx-auto flex min-h-24 max-w-7xl items-center justify-between gap-6 px-5 py-3 sm:px-8 lg:px-10">
        <Link href="/" className="flex items-center gap-4">
          <BrandLogo size="lg" className="gap-4" textClassName="text-2xl sm:text-3xl" />
        </Link>

        <nav className="hidden items-center gap-9 lg:flex">
          {navItems.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="text-xs font-semibold text-[#f0eadf]/85 transition hover:text-[#d6b16a]"
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 sm:flex">
          <Link
            href="/login"
            className="px-2 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#d8d0c2] transition hover:text-[#d6b16a]"
          >
            Member Login
          </Link>
          <Link
            href="/packages"
            className="border border-[#b99352] px-7 py-3 text-xs font-bold uppercase tracking-[0.18em] text-[#d6b16a] transition hover:bg-[#d6b16a] hover:text-[#080705]"
          >
            Start Setup
          </Link>
        </div>
      </div>

      <nav className="grid grid-cols-3 gap-x-2 gap-y-1 border-t border-[#1e1b16] px-5 py-3 sm:flex sm:flex-wrap sm:px-8 lg:hidden">
        {navItems.map(([label, href]) => (
          <Link
            key={href}
            href={href}
            className="px-1 py-2 text-center text-[0.68rem] font-semibold text-[#d8d0c2] sm:text-left"
          >
            {label}
          </Link>
        ))}
        <Link
          href="/login"
          className="px-1 py-2 text-center text-[0.68rem] font-semibold text-[#d8d0c2] hover:text-[#d6b16a] sm:text-left"
        >
          Member Login
        </Link>
      </nav>
    </header>
  );
}

function HeroStillLife() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 hidden bg-[url('/images/homepage-hero-still-life.png')] bg-cover bg-[center_right] lg:block"
      aria-hidden
    >
      <div className="absolute inset-y-0 left-0 w-[48%] bg-[#050505]" />
      <div className="absolute inset-y-0 left-[36%] w-[34%] bg-gradient-to-r from-[#050505] via-[#050505]/84 to-transparent" />
      <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#050505] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#050505] to-transparent" />
      <div className="absolute inset-0 bg-black/12" />
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#050505] text-[#f7f1e7]">
      <HomepageHeader />
      <main className="bg-[#050505] text-[#f7f1e7]">
        <section className="relative isolate overflow-hidden bg-[#050505]">
          <div className="absolute inset-0 -z-10 bg-[#050505]" />
          <HeroStillLife />
          <div className="relative z-20 mx-auto max-w-7xl px-5 pb-10 pt-8 sm:px-8 sm:pt-10 lg:px-10 lg:pb-12 lg:pt-10">
            <div className="relative z-20 flex min-h-[500px] max-w-[540px] flex-col justify-center lg:min-h-[540px]">
              <h1 className="max-w-[540px] font-serif text-[2.85rem] font-semibold leading-[1.04] tracking-[-0.02em] text-[#f8f3ea] sm:text-[3.8rem] lg:text-[4rem]">
                Good businesses get busy.
                <span className="mt-2 block text-[#c7a15d]">
                  Great businesses stay organized.
                </span>
              </h1>
              <GoldRule className="mt-9" />
              <p className="mt-7 max-w-[31rem] text-base leading-8 text-[#e8dfd2] sm:text-lg">
                We capture every customer contact, make sure the right person on your team
                sees it, and keep follow-up moving - so nothing gets lost while you&apos;re busy
                running the business.
              </p>
              <div className="mt-9 flex items-center">
                <Link
                  href="/how-it-works"
                  className="group inline-flex items-center gap-5 text-xs font-bold uppercase tracking-[0.18em] text-[#f3eadc]"
                >
                  <span className="border-b border-[#c7a15d] pb-1">See How It Works</span>
                  <ArrowRight className="h-5 w-5 text-[#c7a15d] transition group-hover:translate-x-1" aria-hidden />
                </Link>
              </div>
            </div>
            <HeroStillLife />
          </div>
        </section>

        <section className="bg-[#050505] px-5 pb-5 sm:px-8 lg:px-10">
          <div className="mx-auto grid max-w-7xl border border-[#2a2925] bg-[#0c0d0b] shadow-[0_24px_80px_rgba(0,0,0,0.42)] lg:grid-cols-[1.1fr_repeat(4,1fr)]">
            <div className="border-b border-[#34312b] px-8 py-9 lg:border-b-0 lg:border-r lg:px-10 lg:py-14">
              <p className="max-w-xs font-serif text-3xl leading-tight text-[#f6efe4]">
                We manage the
                <span className="block italic text-[#c7a15d]">customer work</span>
                that keeps your business moving.
              </p>
            </div>
            {featureItems.map(({ icon: Icon, title, body }) => (
              <div key={title} className="border-b border-[#34312b] px-8 py-9 last:border-b-0 sm:px-10 lg:border-b-0 lg:border-r lg:last:border-r-0">
                <Icon className="h-9 w-9 stroke-[1.35] text-[#c7a15d]" aria-hidden />
                <h2 className="mt-8 max-w-[13rem] text-xl font-semibold leading-snug text-white">
                  {title}
                </h2>
                <p className="mt-4 max-w-[15rem] text-sm leading-7 text-[#c9c0b2]">
                  {body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[#eee8dd] px-5 py-20 text-[#090806] sm:px-8 sm:py-24 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto max-w-4xl text-center">
              <h2 className="font-serif text-4xl font-semibold leading-tight tracking-[-0.03em] text-[#080705] sm:text-6xl">
                You focus on the work.
                <span className="block text-[#a9864e]">We handle the rest.</span>
              </h2>
              <GoldRule className="mx-auto mt-9" />
              <p className="mx-auto mt-8 max-w-2xl text-base leading-8 text-[#524b40]">
                Your team should not have to chase messages, remember every lead, or wonder who
                followed up. We help keep the customer side of the business clear, assigned, and moving.
              </p>
            </div>

            <div className="mt-16 grid gap-y-10 md:grid-cols-5">
              {trustItems.map(({ icon: Icon, title, detail }, index) => (
                <div
                  key={`${title}-${detail}`}
                  className={`flex flex-col items-center px-6 text-center ${
                    index > 0 ? "md:border-l md:border-[#d5cbbb]" : ""
                  }`}
                >
                  <Icon className="h-12 w-12 stroke-[1.25] text-[#11100e]" aria-hidden />
                  <p className="mt-6 text-base font-semibold leading-6 text-[#11100e]">{title}</p>
                  <p className="text-base font-semibold leading-6 text-[#11100e]">{detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#eee8dd] px-5 py-20 text-[#090806] sm:px-8 sm:py-24 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#9b7435]">What Gets Tracked</p>
              <h2 className="mt-5 font-serif text-4xl font-semibold leading-tight tracking-[-0.02em] text-[#080705] sm:text-5xl">
                See exactly what your system handled.
              </h2>
              <p className="mt-6 text-base leading-8 text-[#524b40]">
                Every active setup includes a dashboard view of what was captured, routed, and followed up on — so your team always knows what happened, not just what was configured.
              </p>
            </div>
            <div className="mt-12 grid gap-px border border-[#2a2925] bg-[#2a2925] sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Missed calls captured", "Every unanswered call is logged and followed up on automatically."],
                ["Customer replies organized", "Texts, messages, and responses are kept in one visible place."],
                ["Leads surfaced", "New service requests are separated from routine messages and flagged for the team."],
                ["Follow-ups sent", "Scheduled follow-up messages are tracked so nothing falls between the cracks."],
                ["Urgent requests flagged", "High-priority contacts are escalated before they go cold."],
                ["Team handoffs completed", "Assigned tasks and routing steps are confirmed as completed."]
              ].map(([title, description]) => (
                <div key={title} className="bg-[#0b0a08] p-7">
                  <CheckCircle2 className="h-5 w-5 text-[#c7a15d]" aria-hidden />
                  <h3 className="mt-4 text-base font-semibold text-[#f4efe7]">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#b8afa2]">{description}</p>
                </div>
              ))}
            </div>
            <p className="mt-8 text-sm text-[#5d554b]">
              Monthly summary reports are included with every package — so you can see what the system handled without digging through the dashboard.
            </p>
          </div>
        </section>

        <section className="bg-[#080806] px-5 py-20 sm:px-8 lg:px-10">
          <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#c7a15d]">
                Managed setup
              </p>
              <h2 className="mt-5 max-w-2xl font-serif text-4xl font-semibold leading-tight tracking-[-0.03em] text-[#f7f1e7] sm:text-6xl">
                This is not another dashboard for you to manage.
              </h2>
            </div>
            <div>
              <p className="text-lg leading-8 text-[#d7cec0]">
                We help shape the system around how your business actually handles customers:
                what needs a fast alert, what becomes a lead, who owns the next step, and what
                should be reviewed before activation.
              </p>
              <div className="mt-8 space-y-4">
                {setupPoints.map((item) => (
                  <div key={item} className="flex gap-4 border-t border-[#2d2a24] pt-4">
                    <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 stroke-[1.5] text-[#c7a15d]" aria-hidden />
                    <p className="text-sm leading-7 text-[#d7cec0]">{item}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 border-t border-[#2d2a24] pt-5">
                <p className="text-sm leading-6 text-[#b8afa2]">
                  <span className="font-semibold text-[#d8b46f]">Setup timeline:</span>{" "}
                  Most standard setups are completed within a few business days after your business details are approved.
                </p>
              </div>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/packages"
                  className="inline-flex h-14 items-center justify-center border border-[#d8b46c] bg-[#d8b46c] px-8 text-xs font-bold uppercase tracking-[0.18em] text-[#080705] transition hover:bg-[#efcf8a]"
                >
                  Start Setup
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex h-14 items-center justify-center border border-[#5b503d] px-8 text-xs font-bold uppercase tracking-[0.18em] text-[#f7f1e7] transition hover:border-[#c7a15d]"
                >
                  View Pricing
                </Link>
              </div>
              <p className="mt-5 text-xs leading-6 text-[#5d554b]">
                Ask about our pilot setup option — designed for businesses that want to see the system work before committing long-term.
              </p>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
