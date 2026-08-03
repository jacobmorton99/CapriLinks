"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

import { PublicPage } from "@/components/public-shell";
import { Button } from "@/components/ui/button";
import { getPricingPlan, type PlanSlug } from "@/lib/site-data";
import { cn } from "@/lib/utils";

interface QuestionOption {
  value: PlanSlug;
  label: string;
  detail: string;
}

interface Question {
  id: string;
  question: string;
  options: QuestionOption[];
}

// Remapped 2026-07-27 (docs/caprilinks-phase0-reconciliation-2026-07.md §2): live
// answering/qualification is now baseline Standard, not a Pro differentiator, so
// former "pro" options now recommend "standard" and former "pro_plus" options now
// recommend "pro". This means most questions below have two options that both
// resolve to "standard" — functionally correct, but the copy needs a real rewrite
// pass, not just this remap, and this quiz cannot currently recommend Enterprise
// at all (no question probes multi-location/custom-integration needs). Flagged,
// not fixed, in this pass.
const QUESTIONS: Question[] = [
  {
    id: "primary_need",
    question: "What is your main goal for getting AI support?",
    options: [
      {
        value: "standard",
        label: "Capture missed calls for a team callback",
        detail: "Collect the essentials after an unanswered call so your team can follow up."
      },
      {
        value: "standard",
        label: "Answer live and qualify callers",
        detail: "Handle approved questions and service intake before routing the caller to your team."
      },
      {
        value: "pro",
        label: "Define ownership after the conversation",
        detail: "Choose the five-role roster while the added Follow-Up, Office Manager, and Dispatcher Workers remain planned."
      }
    ]
  },
  {
    id: "during_call",
    question: "What should the AI handle during a call?",
    options: [
      {
        value: "standard",
        label: "A short missed-call intake",
        detail: "Capture the caller's name, callback number, reason, service, location, and basic urgency."
      },
      {
        value: "standard",
        label: "A live, business-approved conversation",
        detail: "Answer approved questions, collect deeper intake, and assess urgency and fit."
      },
      {
        value: "pro",
        label: "The verified call plus the five-role Pro roster",
        detail: "The Receptionist handles the verified phone path; the added Pro Workers are planned, not active workflow automation."
      }
    ]
  },
  {
    id: "after_conversation",
    question: "What should happen after the first conversation?",
    options: [
      {
        value: "standard",
        label: "Save the intake so a person can respond",
        detail: "Store the transcript, summary, and intake record for human review."
      },
      {
        value: "standard",
        label: "Keep the next action with my team",
        detail: "The AI captures context; a person handles callbacks, booking, transfer, and commitments."
      },
      {
        value: "pro",
        label: "Assign future ownership across five roles",
        detail: "Pro defines follow-up, administration, and dispatch ownership, but those added runtimes are planned."
      }
    ]
  },
  {
    id: "intake_depth",
    question: "How much caller context does your team need?",
    options: [
      {
        value: "standard",
        label: "The callback essentials",
        detail: "A clear reason for calling plus service, location, and basic urgency is enough."
      },
      {
        value: "standard",
        label: "Deeper qualification and fit",
        detail: "The team needs approved service intake and more context before taking over."
      },
      {
        value: "pro",
        label: "Context for the complete Pro role model",
        detail: "Use the verified intake while reviewing how planned roles would divide follow-up, administration, and dispatch."
      }
    ]
  },
  {
    id: "human_approval",
    question: "How should people stay involved?",
    options: [
      {
        value: "standard",
        label: "My team decides what happens on the callback",
        detail: "The AI captures and organizes the request; a person handles the next conversation."
      },
      {
        value: "standard",
        label: "The AI handles approved answers, then saves the intake",
        detail: "People review the record and take every external action or commitment."
      },
      {
        value: "pro",
        label: "People remain responsible while Pro roles are planned",
        detail: "The package defines ownership without representing unbuilt Worker workflows as active."
      }
    ]
  },
  {
    id: "operating_fit",
    question: "Which operating pattern sounds most like your team?",
    options: [
      {
        value: "standard",
        label: "We mainly need dependable missed-call coverage",
        detail: "Our team can handle callbacks once the request is captured clearly."
      },
      {
        value: "standard",
        label: "We need live answers and structured intake",
        detail: "Callers receive an approved response and our team reviews the saved context."
      },
      {
        value: "pro",
        label: "We want the five-role Pro operating model",
        detail: "We understand the added Follow-Up, Office Manager, and Dispatcher Workers are planned."
      }
    ]
  },
  {
    id: "readiness",
    question: "What information is your team ready to provide?",
    options: [
      {
        value: "standard",
        label: "Basic business and callback details",
        detail: "We can confirm services, locations, contacts, and the essentials to collect."
      },
      {
        value: "standard",
        label: "Approved answers and intake boundaries",
        detail: "We can define what the AI may say and collect, plus what must stay with a person."
      },
      {
        value: "pro",
        label: "A five-role responsibility model we are ready to review",
        detail: "We can document future follow-up, administration, and dispatch boundaries without assuming those runtimes exist."
      }
    ]
  }
];

const SCORE: Record<PlanSlug, number> = { standard: 1, pro: 2, pro_plus: 2, enterprise: 3 };

function getRecommendation(answers: Record<string, PlanSlug>): PlanSlug {
  const values = Object.values(answers);
  if (!values.length) return "standard";
  // A required higher-tier behavior cannot be averaged away by simpler
  // answers elsewhere. Recommend the lowest package that covers the most
  // advanced capability the customer explicitly selected. Enterprise is not
  // currently reachable through this question set — see the note above QUESTIONS.
  const requiredTier = Math.max(...values.map((value) => SCORE[value]));
  if (requiredTier >= SCORE.pro) return "pro";
  return "standard";
}

type Step = "questions" | "result";

export default function GetStartedPage() {
  const [answers, setAnswers] = useState<Record<string, PlanSlug>>({});
  const [step, setStep] = useState<Step>("questions");

  const answeredCount = Object.keys(answers).length;
  const allAnswered = QUESTIONS.every((question) => question.id in answers);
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
      <div className="border-b border-[#c7a15d]/10 bg-[#050505]">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <Link
            href="/packages"
            className="inline-flex items-center gap-1.5 text-sm text-[#b8afa2] transition hover:text-[#d8b46f]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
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
                Answer 7 quick questions and we&apos;ll recommend whether Standard or Pro
                is the best starting point for your team. Multi-location or custom-integration needs are
                scoped separately under Enterprise.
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
                Based on your answers. You can compare the recommendation with every package before continuing.
              </p>
            </>
          )}
        </div>
      </div>

      <div className="min-h-[60vh] bg-[#080807] text-[#f4efe7]">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
          {step === "questions" && (
            <>
              <div
                className="mb-8"
                role="progressbar"
                aria-label="Package fit questionnaire progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                aria-valuetext={`${answeredCount} of ${QUESTIONS.length} questions answered`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#a29f98]">
                    {answeredCount} of {QUESTIONS.length} answered
                  </span>
                  <span className="text-xs font-medium text-[#a29f98]">{progress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2a2925]" aria-hidden>
                  <div
                    className="h-1.5 rounded-full bg-[#c7a15d] transition-all duration-500 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <div className="space-y-4">
                {QUESTIONS.map((question, index) => (
                  <fieldset
                    key={question.id}
                    className="overflow-hidden border border-[#2a2925] bg-[#0b0a08]"
                  >
                    <legend className="sr-only">{question.question}</legend>
                    <div className="flex items-start gap-3 border-b border-[#2a2925] px-5 py-4">
                      <span
                        className={cn(
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                          answers[question.id]
                            ? "bg-[#c7a15d] text-[#080705]"
                            : "bg-[#232323] text-[#7d7469]"
                        )}
                        aria-hidden
                      >
                        {answers[question.id] ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                        ) : (
                          index + 1
                        )}
                      </span>
                      <p className="text-sm font-semibold leading-6 text-[#f4efe7]" aria-hidden>
                        {question.question}
                      </p>
                    </div>

                    <div className="divide-y divide-[#2a2925]">
                      {question.options.map((option) => {
                        const selected = answers[question.id] === option.value;
                        const detailId = `${question.id}-${option.value}-detail`;

                        return (
                          <label
                            key={option.value}
                            className={cn(
                              "flex cursor-pointer items-start gap-3 px-5 py-3.5 text-left transition-colors",
                              selected
                                ? "bg-[#100f0d] text-[#f4efe7]"
                                : "bg-[#0b0a08] text-[#f4efe7] hover:bg-[#161616]"
                            )}
                          >
                            <input
                              type="radio"
                              name={question.id}
                              value={option.value}
                              checked={selected}
                              onChange={() =>
                                setAnswers((previous) => ({
                                  ...previous,
                                  [question.id]: option.value
                                }))
                              }
                              aria-describedby={detailId}
                              className="mt-1 h-4 w-4 shrink-0 accent-[#9b7435]"
                            />
                            <span>
                              <span className="block text-sm font-medium leading-5">{option.label}</span>
                              <span
                                id={detailId}
                                className={cn(
                                  "mt-0.5 block text-xs leading-5",
                                  selected ? "text-[#b8afa2]" : "text-[#7d7469]"
                                )}
                              >
                                {option.detail}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}

                <div className="flex items-center gap-4 pt-2">
                  <Button
                    type="button"
                    onClick={handleSubmit}
                    disabled={!allAnswered}
                    className="bg-[#d8b46f] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d] disabled:opacity-40"
                  >
                    See my recommendation
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                  {!allAnswered && (
                    <p className="text-sm text-[#a29f98]" aria-live="polite">
                      {QUESTIONS.length - answeredCount} question
                      {QUESTIONS.length - answeredCount === 1 ? "" : "s"} remaining
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {step === "result" && recommendation && (
            <div className="space-y-5">
              <PackageResult recommendation={recommendation} />
              <button
                type="button"
                onClick={handleReset}
                className="text-sm text-[#7d7469] underline-offset-4 hover:text-[#a29f98] hover:underline"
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

function PackageResult({ recommendation }: { recommendation: PlanSlug }) {
  const plan = getPricingPlan(recommendation);
  if (!plan) return null;
  const tagColor =
    plan.slug === "pro"
      ? "border-[#c7a15d]/40 bg-[#c7a15d]/10 text-[#d8b46f]"
      : plan.slug === "enterprise"
        ? "border-[#e8c87a]/50 bg-[#e8c87a]/15 text-[#e8c87a]"
        : "border-[#b8afa2]/40 bg-[#b8afa2]/10 text-[#b8afa2]";
  const nextSteps = plan.selfServe
    ? [
        "Review the package recap and continue to account creation",
        "Add your approved business details and call-handling preferences",
        "Review the full setup and pricing before payment",
        "Complete managed review and testing before activation"
      ]
    : [
        "Review Enterprise and run the business-context experience",
        "Talk through your operating footprint and centralized or custom needs",
        "Review scope, integrations, and pricing before anything is charged",
        "Continue through the same managed review, testing, and activation pipeline"
      ];

  return (
    <>
      <div className="overflow-hidden border border-[#c7a15d]/25 shadow-2xl shadow-black/10">
        <div className="bg-[#080807] px-6 py-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]/70">
                Recommended Package
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-[#f4efe7]">{plan.name}</h2>
            </div>
            <div className="text-right">
              <span className={cn("inline-block rounded-full border px-3 py-1 text-xs font-semibold", tagColor)}>
                {plan.recommendationTag}
              </span>
              <p className="mt-3 text-xl font-semibold text-[#f4efe7]">
                {plan.monthlyPrefix ? `${plan.monthlyPrefix} ` : ""}{plan.monthly}
              </p>
              <p className="text-xs text-[#b8afa2]">{plan.setup} one-time</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-[#cfc6b8]">{plan.recommendationWhy}</p>
        </div>

        <div className="bg-[#0b0a08] px-6 py-5">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#c7a15d]">
            What&apos;s included
          </p>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {plan.features.map((feature) => (
              <li key={feature} className="flex items-start gap-2 text-sm text-[#cfc6b8]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#c7a15d]" aria-hidden />
                {feature}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border border-[#2a2925] bg-[#0b0a08] px-5 py-4">
        <p className="text-sm font-semibold text-[#f4efe7]">What happens after you choose this package</p>
        <div className="mt-3 space-y-2">
          {nextSteps.map((stepText, index) => (
            <div key={stepText} className="flex items-start gap-2.5 text-sm text-[#a29f98]">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#232323] text-xs font-semibold text-[#a29f98]">
                {index + 1}
              </span>
              {stepText}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild className="bg-[#d8b46f] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]">
          <Link href={`/setup?plan=${plan.slug}`}>
            Review {plan.name}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
        {plan.selfServe ? (
          <Button asChild variant="outline" className="border-[#2a2925] bg-[#0b0a08] text-[#f4efe7] hover:bg-[#161616]">
            <Link href="/login">Sign in</Link>
          </Button>
        ) : null}
        <Button asChild variant="outline" className="border-[#2a2925] bg-[#0b0a08] text-[#f4efe7] hover:bg-[#161616]">
          <Link href="/packages">Compare all packages</Link>
        </Button>
      </div>
    </>
  );
}
