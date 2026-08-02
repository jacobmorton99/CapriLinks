"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getStoredPackageExperience,
  type PackageExperienceContext
} from "@/lib/package-selection/storage";
import { createClient } from "@/lib/supabase/client";
import { recordLoginAudit } from "@/app/actions/auth";

const modeHero: Record<string, { heading: string; sub: string }> = {
  login: {
    heading: "Your CapriLinks workspace, ready when you are.",
    sub: "Sign in to review your Business AI Profile, leads, communication, and activation status.",
  },
  signup: {
    heading: "Start preparing your business AI system.",
    sub: "Create your account so your package choice, setup answers, and activation path stay saved.",
  },
  forgot: {
    heading: "Recover your account.",
    sub: "Enter your email and we'll send you a secure link to reset your password.",
  },
  reset: {
    heading: "Set a new password.",
    sub: "Choose a strong password to keep your account secure.",
  },
};

export function AuthCard({
  title,
  description,
  mode,
  devModeEnabled = false,
  next,
}: {
  title: string;
  description: string;
  mode: "login" | "signup" | "forgot" | "reset";
  devModeEnabled?: boolean;
  next?: string;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [experienceContext, setExperienceContext] = useState<PackageExperienceContext | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageType, setMessageType] = useState<"error" | "info">("error");
  const [pending, setPending] = useState(false);
  const showName = mode === "signup";
  const showPassword = mode === "login" || mode === "signup" || mode === "reset";
  const hero = modeHero[mode];

  useEffect(() => {
    if (mode !== "signup") return;
    const stored = getStoredPackageExperience();
    if (!stored) return;
    setExperienceContext(stored);
    setBusinessName(stored.businessName);
  }, [mode]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      setMessageType("error");
      setMessage("Supabase is not configured. Add the required values to .env.local.");
      return;
    }

    setPending(true);
    const supabase = createClient();

    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await recordLoginAudit();
        router.push(next ?? "/dashboard");
        router.refresh();
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              business_name: businessName,
              phone,
              selected_plan: experienceContext?.planSlug,
              business_category: experienceContext?.businessCategory,
              service_area: experienceContext?.serviceArea,
              location_name: experienceContext?.locationName,
              location_count: experienceContext?.locationCount,
              customer_channel: experienceContext?.customerChannel,
              phone_environment: experienceContext?.phoneEnvironment,
              desired_outcome: experienceContext?.desiredOutcome
            },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next ?? "/onboarding")}`,
          },
        });
        if (error) throw error;
        if (data.session) {
          router.push(next ?? "/onboarding");
          router.refresh();
        } else {
          setMessageType("info");
          setMessage("Check your email to confirm your account, then sign in.");
        }
      } else if (mode === "forgot") {
        const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        setMessageType("info");
        setMessage("Password reset instructions have been sent.");
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        router.push("/business-ai-profile");
        router.refresh();
      }
    } catch (error) {
      setMessageType("error");
      setMessage(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setPending(false);
    }
  }

  function startDevCustomerSession() {
    document.cookie = "bacc_dev_customer=true; path=/; max-age=86400; samesite=lax";
    window.location.href = "/business-ai-profile";
  }

  return (
    <main className="auth-surface">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <section>
          <Link href="/" className="flex items-center gap-3" aria-label="CapriLinks home">
            <BrandLogo variant="primary" size="xl" />
          </Link>
          <h1 className="mt-8 max-w-xl text-4xl font-medium uppercase leading-[0.94] tracking-[-0.055em] text-[#f5f5f1] sm:text-5xl">
            {hero.heading}
          </h1>
          {/*
            Public progress follows the four customer-facing steps, not the
            seven internal activation stages. Creating the account is part of
            step 1 (Choose Your Package): compare, select the location, create
            the account. INTERNAL_ACTIVATION_STAGES stays internal.
          */}
          {mode === "signup" ? (
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#d8b46f]">
              Step 1 of 4 · Choose Your Package
            </p>
          ) : null}
          <p className="mt-4 max-w-xl text-sm leading-6 text-[#7d7469]">
            {hero.sub}
          </p>
        </section>

        <Card className="border-[#c7a15d]/20 bg-[#0a0907] shadow-2xl shadow-black/40">
          <CardHeader>
            <CardTitle className="text-[#f4efe7]">{title}</CardTitle>
            <CardDescription className="text-[#7d7469]">{description}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              {showName && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-[#b8afa2]" htmlFor="auth-full-name">Full name</label>
                  <Input
                    id="auth-full-name"
                    className="border-[#c7a15d]/15 bg-[#080705] text-[#f4efe7] placeholder:text-[#6b6256] focus-visible:ring-[#c7a15d]/40"
                    placeholder="Jane Smith"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    required
                  />
                </div>
              )}
              {mode === "signup" && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-[#b8afa2]" htmlFor="auth-business-name">Business name</label>
                  <Input
                    id="auth-business-name"
                    className="border-[#c7a15d]/15 bg-[#080705] text-[#f4efe7] placeholder:text-[#6b6256] focus-visible:ring-[#c7a15d]/40"
                    placeholder="Example Business"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    autoComplete="organization"
                    required
                  />
                </div>
              )}
              {mode !== "reset" && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-[#b8afa2]" htmlFor="auth-email">Email</label>
                  <Input
                    id="auth-email"
                    className="border-[#c7a15d]/15 bg-[#080705] text-[#f4efe7] placeholder:text-[#6b6256] focus-visible:ring-[#c7a15d]/40"
                    placeholder="you@company.com"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
              )}
              {mode === "signup" && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-[#b8afa2]" htmlFor="auth-phone">Phone</label>
                  <Input
                    id="auth-phone"
                    className="border-[#c7a15d]/15 bg-[#080705] text-[#f4efe7] placeholder:text-[#6b6256] focus-visible:ring-[#c7a15d]/40"
                    placeholder="(555) 555-0123"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    autoComplete="tel"
                    required
                  />
                </div>
              )}
              {showPassword && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-[#b8afa2]" htmlFor="auth-password">Password</label>
                  <Input
                    id="auth-password"
                    className="border-[#c7a15d]/15 bg-[#080705] text-[#f4efe7] placeholder:text-[#6b6256] focus-visible:ring-[#c7a15d]/40"
                    placeholder={mode === "reset" ? "New password" : "••••••••"}
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    minLength={mode === "login" ? undefined : 8}
                    required
                  />
                </div>
              )}
              <Button
                disabled={pending}
                type="submit"
                className="w-full bg-[#d8b46f] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]"
              >
                {pending ? "Working..." : mode === "login" ? "Sign in" : mode === "forgot" ? "Send reset link" : mode === "signup" ? "Create Account & Select Location" : "Continue"}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
              {message && (
                <p className={`rounded border p-3 text-sm ${
                  messageType === "error"
                    ? "border-red-900/40 bg-red-950/30 text-red-300"
                    : "border-[#c7a15d]/20 bg-[#c7a15d]/5 text-[#cfc6b8]"
                }`}>
                  {message}
                </p>
              )}
              {mode === "login" && devModeEnabled && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full border-[#c7a15d]/20 bg-[#0a0907] text-[#b8afa2] hover:border-[#c7a15d]/40 hover:text-[#f4efe7]"
                  onClick={startDevCustomerSession}
                >
                  Open Local Demo
                </Button>
              )}
            </form>
            <div className="mt-5 flex items-center justify-between border-t border-[#c7a15d]/10 pt-4 text-xs">
              <div className="flex gap-4">
                {mode !== "login" && (
                  <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="text-[#5d554b] hover:text-[#b8afa2]">
                    Sign in
                  </Link>
                )}
                {mode !== "signup" && (
                  <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="text-[#5d554b] hover:text-[#b8afa2]">
                    Create account
                  </Link>
                )}
                {mode !== "forgot" && mode !== "reset" && (
                  <Link href="/forgot-password" className="text-[#5d554b] hover:text-[#b8afa2]">
                    Forgot password?
                  </Link>
                )}
              </div>
              {mode === "login" && (
                <Link href="/admin/login" className="text-[#5d554b] hover:text-[#b8afa2]">
                  Platform admin? Sign in here
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
