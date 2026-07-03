"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

import { PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ─── QUESTIONS ────────────────────────────────────────────────────────────────

type Weight = "standard" | "pro" | "pro_plus";

interface QuestionOption {
  value: Weight;
  label: string;
  detail: string;
}

interface Question {
  id: string;
  question: string;
  options: QuestionOption[];
}

const QUESTIONS: Question[] = [
  {
    id: "primary_need",
    question: "What's your main goal for getting AI support?",
    options: [
      {
        value: "standard",
        label: "Recover missed calls and capture leads quickly",
        detail: "Don't lose customers when no one's available to pick up"
      },
      {
        value: "pro",
        label: "Answer detailed questions and qualify leads automatically",
        detail: "Handle service-specific questions and route the right leads to your team"
      },
      {
        value: "pro_plus",
        label: "Automate follow-ups, CRM updates, and operational workflows",
        detail: "Full lifecycle automation from first contact through task and follow-up management"
      }
    ]
  },
  {
    id: "question_complexity",
    question: "How complex are the questions customers ask before booking?",
    options: [
      {
        value: "standard",
        label: "Mostly basic — hours, location, pricing, or services",
        detail: "Customers mainly want to confirm availability or get a callback"
      },
      {
        value: "pro",
        label: "Moderate — service specifics, eligibility, or availability",
        detail: "Customers compare options and ask follow-up questions before deciding"
      },
      {
        value: "pro_plus",
        label: "Complex — multi-step intake, custom qualification",
        detail: "Customers go through a detailed intake process before you can help them"
      }
    ]
  },
  {
    id: "scheduling",
    question: "Does your business handle appointment or booking requests?",
    options: [
      {
        value: "standard",
        label: "No — basic callback requests are enough for now",
        detail: "We collect the customer's info and call them back"
      },
      {
        value: "pro",
        label: "Yes — customers frequently want to schedule or book",
        detail: "Handling booking or appointment inquiries would save us real time"
      },
      {
        value: "pro_plus",
        label: "Yes — and it needs to connect with our CRM or scheduling system",
        detail: "Bookings need to flow into our existing tools automatically"
      }
    ]
  },
  {
    id: "lead_handling",
    question: "How do you want leads handled after first contact?",
    options: [
      {
        value: "standard",
        label: "Notify my team — they handle follow-up manually",
        detail: "I need to know about leads; I'll decide what to do next"
      },
      {
        value: "pro",
        label: "Qualify the lead and route it with basic automation",
        detail: "Filter and prioritize leads before they reach my team"
      },
      {
        value: "pro_plus",
        label: "Full automation — tasks, CRM updates, follow-up messages",
        detail: "Leads should flow through a defined process without manual hand-holding"
      }
    ]
  },
  {
    id: "automation",
    question: "How much workflow automation does your team need?",
    options: [
      {
        value: "standard",
        label: "Just notifications and basic text follow-up",
        detail: "Keep it simple — I want the essentials working reliably"
      },
      {
        value: "pro",
        label: "Some — task creation, reminders, escalation rules",
        detail: "A few automation rules would make a real difference for my team"
      },
      {
        value: "pro_plus",
        label: "Full — multi-step workflows, reporting, operational alerts",
        detail: "My team runs on process and I need the AI to match that"
      }
    ]
  },
  {
    id: "website",
    question: "Do you have a website or Google Business Profile to draw from?",
    options: [
      {
        value: "standard",
        label: "Not yet, or we only need to answer basic business questions",
        detail: "Business name, hours, location, and services covers what customers ask"
      },
      {
        value: "pro",
        label: "Yes — and we want AI to use our website content when answering",
        detail: "Customers reference our service pages and we want accurate answers"
      },
      {
        value: "pro_plus",
        label: "Yes — and it needs to be integrated with our full operations setup",
        detail: "Our website, CRM, and workflows need to work together"
      }
    ]
  },
  {
    id: "readiness",
    question: "How ready is your team to complete setup?",
    options: [
      {
        value: "standard",
        label: "Ready to start — we have basic business info available",
        detail: "We can fill in hours, services, and contact info and get going"
      },
      {
        value: "pro",
        label: "Ready — we have service details, FAQs, and lead handling preferences",
        detail: "We have what's needed to set up qualification and routing rules"
      },
      {
        value: "pro_plus",
        label: "Ready — we have CRM access, workflow specs, and full team details",
        detail: "We're prepared to complete a full business operations setup"
      }
    ]
  }
];

// ─── SCORING ──────────────────────────────────────────────────────────────────

type PackageRec = "standard" | "pro" | "pro_plus";

const SCORE: Record<Weight, number> = { standard: 1, pro: 2, pro_plus: 3 };

function getRecommendation(answers: Record<string, Weight>): PackageRec {
  const values = Object.values(answers);
  if (!values.length) return "standard";
  const avg = values.reduce((sum, v) => sum + SCORE[v], 0) / values.length;
  if (avg >= 2.5) return "pro_plus";
  if (avg >= 1.7) return "pro";
  return "standard";
}

// ─── PAGE ─────────────────────────────────────────────────────────────────────

type Step = "questions" | "result";

export default function GetStartedPage() {
  const [answers, setAnswers] = useState<Record<string, Weight>>({});
  const [step, setStep] = useState<Step>("questions");

  const answeredCount = Object.keys(answers).length;
  const allAnswered = QUESTIONS.every((q) => q.id in answers);
  const progress = Math.round((answeredCount / QUESTIONS.length) * 100);
  const recommendation = step === "result" ? getRecommendation(answers) : null;

  function handleSubmit() {
    if (allAnswered) setStep("result");
  }

  function handleReset() {
    setAnswers({});
    setStep("questions");
  }

  return (
    <PublicPage>
      {/* ── Dark hero header ── */}
      <div className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <Link
            href="/packages"
            className="inline-flex items-center gap-1.5 text-sm text-[#b8afa2] transition hover:text-[#d8b46f]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            View all packages
          </Link>

          {step === "questions" ? (
            <>
              <p className="mt-6 text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">
                Package Fit Quiz
              </p>
              <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.05] text-[#f4efe7]">
                Find the right package for your business.
              </h1>
              <p className="mt-4 text-base leading-7 text-[#b8afa2]">
                Answer 7 quick questions and we&apos;ll recommend whether Standard, Pro, or Pro+
                is the best starting point for your team.
              </p>
            </>
          ) : (
            <>
              <p className="mt-6 text-xs font-semibold uppercase tracking-[0.26em] text-[#c7a15d]">
                Your Recommendation
              </p>
              <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.05] text-[#f4efe7]">
                Here&apos;s the package that fits your business.
              </h1>
              <p className="mt-4 text-base leading-7 text-[#b8afa2]">
                Based on your answers. You can always upgrade your package as your needs grow.
              </p>
            </>
          )}
        </div>
      </div>

      {/* ── Cream content area ── */}
      <div className="min-h-[60vh] bg-[#eee8dd] text-[#100f0d]">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">

          {/* Questions */}
          {step === "questions" && (
            <>
              {/* Progress bar */}
              <div className="mb-8">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5d554b]">
                    {answeredCount} of {QUESTIONS.length} answered
                  </span>
                  <span className="text-xs font-medium text-[#5d554b]">{progress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#d7cbbb]">
                  <div
                    className="h-1.5 rounded-full bg-[#c7a15d] transition-all duration-500 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <div className="space-y-4">
                {QUESTIONS.map((q, i) => (
                  <div
                    key={q.id}
                    className="overflow-hidden border border-[#d7cbbb] bg-[#f6f0e6]"
                  >
                    {/* Question header */}
                    <div className="flex items-start gap-3 border-b border-[#d7cbbb] px-5 py-4">
                      <span
                        className={cn(
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                          answers[q.id]
                            ? "bg-[#c7a15d] text-[#080705]"
                            : "bg-[#e4dcd1] text-[#7d7469]"
                        )}
                      >
                        {answers[q.id] ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                        ) : (
                          i + 1
                        )}
                      </span>
                      <p className="text-sm font-semibold leading-6 text-[#100f0d]">
                        {q.question}
                      </p>
                    </div>

                    {/* Options */}
                    <div className="divide-y divide-[#d7cbbb]">
                      {q.options.map((opt) => {
                        const selected = answers[q.id] === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.id]: opt.value }))
                            }
                            className={cn(
                              "w-full px-5 py-3.5 text-left transition-colors",
                              selected
                                ? "bg-[#100f0d] text-[#f4efe7]"
                                : "bg-[#f6f0e6] text-[#100f0d] hover:bg-[#ede3d5]"
                            )}
                          >
                            <p className="text-sm font-medium leading-5">{opt.label}</p>
                            <p
                              className={cn(
                                "mt-0.5 text-xs leading-5",
                                selected ? "text-[#b8afa2]" : "text-[#7d7469]"
                              )}
                            >
                              {opt.detail}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="flex items-center gap-4 pt-2">
                  <Button
                    onClick={handleSubmit}
                    disabled={!allAnswered}
                    className="bg-[#d8b46f] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d] disabled:opacity-40"
                  >
                    See my recommendation
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  {!allAnswered && (
                    <p className="text-sm text-[#5d554b]">
                      {QUESTIONS.length - answeredCount} question
                      {QUESTIONS.length - answeredCount === 1 ? "" : "s"} remaining
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Result */}
          {step === "result" && recommendation && (
            <div className="space-y-5">
              <PackageResult recommendation={recommendation} />
              <button
                onClick={handleReset}
                className="text-sm text-[#7d7469] underline-offset-4 hover:text-[#5d554b] hover:underline"
              >
                Retake the questionnaire
              </button>
            </div>
          )}
        </div>
      </div>
    </PublicPage>
  );
}

// ─── RESULT DATA ──────────────────────────────────────────────────────────────

interface PackageData {
  name: string;
  tag: string;
  tagColor: string;
  why: string;
  features: string[];
  accentCheck: string;
}

const PACKAGE_DATA: Record<PackageRec, PackageData> = {
  standard: {
    name: "Standard",
    tag: "Best starting point",
    tagColor: "border-[#b8afa2]/40 bg-[#b8afa2]/10 text-[#b8afa2]",
    why:
      "Your business mainly needs reliable first contact, missed call recovery, and lead capture. Standard is the focused starting point — live quickly with the essentials, expand from there.",
    features: [
      "Missed call follow-up",
      "SMS text-back to customers",
      "Lead capture and team notifications",
      "Conversation history",
      "Business profile management",
      "Managed activation and setup"
    ],
    accentCheck: "text-[#c7a15d]"
  },
  pro: {
    name: "Pro",
    tag: "Most popular",
    tagColor: "border-[#c7a15d]/40 bg-[#c7a15d]/10 text-[#d8b46f]",
    why:
      "Your customers ask detailed questions and your team needs lead qualification and scheduling support. Pro adds the FAQ, intake, and booking layer that Standard doesn't cover.",
    features: [
      "Everything in Standard",
      "FAQ and service question handling",
      "Lead qualification and routing",
      "Booking and scheduling assistance",
      "Website content for AI answers",
      "Escalation and handoff rules"
    ],
    accentCheck: "text-[#c7a15d]"
  },
  pro_plus: {
    name: "Pro+",
    tag: "Full operations",
    tagColor: "border-[#e8c87a]/50 bg-[#e8c87a]/15 text-[#e8c87a]",
    why:
      "Your operation runs on process. Pro+ adds full workflow automation, CRM integration, and multi-step follow-up — built for businesses that need AI across the entire customer lifecycle.",
    features: [
      "Everything in Pro",
      "Task and follow-up automation",
      "CRM integration",
      "Multi-step workflow rules",
      "Operational reporting",
      "Priority support and onboarding"
    ],
    accentCheck: "text-[#c7a15d]"
  }
};

// ─── RESULT COMPONENT ─────────────────────────────────────────────────────────

function PackageResult({ recommendation }: { recommendation: PackageRec }) {
  const pkg = PACKAGE_DATA[recommendation];

  return (
    <>
      {/* Recommendation card */}
      <div className="overflow-hidden border border-[#c7a15d]/25 shadow-2xl shadow-black/10">
        {/* Dark header */}
        <div className="bg-[#080807] px-6 py-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]/70">
                Recommended Package
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-[#f4efe7]">{pkg.name}</h2>
            </div>
            <span
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold",
                pkg.tagColor
              )}
            >
              {pkg.tag}
            </span>
          </div>
          <p className="mt-4 text-sm leading-6 text-[#cfc6b8]">{pkg.why}</p>
        </div>

        {/* Cream body */}
        <div className="bg-[#f6f0e6] px-6 py-5">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#9b7435]">
            What&apos;s included
          </p>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {pkg.features.map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-[#2a241d]">
                <CheckCircle2
                  className={cn("mt-0.5 h-4 w-4 shrink-0", pkg.accentCheck)}
                  aria-hidden
                />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* What happens next */}
      <div className="border border-[#d7cbbb] bg-[#f6f0e6] px-5 py-4">
        <p className="text-sm font-semibold text-[#100f0d]">What happens after you create an account</p>
        <div className="mt-3 space-y-2">
          {[
            "Complete your Business AI Profile with your business details",
            "Our team reviews your setup and configuration",
            "We confirm your activation path and go live together"
          ].map((stepText, i) => (
            <div key={stepText} className="flex items-start gap-2.5 text-sm text-[#5d554b]">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e4dcd1] text-xs font-semibold text-[#5d554b]">
                {i + 1}
              </span>
              {stepText}
            </div>
          ))}
        </div>
      </div>

      {/* CTAs */}
      <div className="flex flex-wrap gap-3">
        <Button asChild className="bg-[#d8b46f] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
          <Link href="/signup">
            Create your account
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
        <Button asChild variant="outline" className="border-[#d7cbbb] bg-[#f6f0e6] text-[#100f0d] hover:bg-[#ede3d5]">
          <Link href="/login">Sign in</Link>
        </Button>
        <Button asChild variant="outline" className="border-[#d7cbbb] bg-[#f6f0e6] text-[#100f0d] hover:bg-[#ede3d5]">
          <Link href="/packages">Compare all packages</Link>
        </Button>
      </div>
    </>
  );
}
