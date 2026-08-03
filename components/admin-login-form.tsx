"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export function AdminLoginForm({ devModeEnabled = false }: { devModeEnabled?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      setMessage("Supabase is not configured. Add the required values to .env.local.");
      return;
    }

    setPending(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      setMessage(error?.message ?? "Unable to sign in.");
      setPending(false);
      return;
    }

    window.location.href = "/admin/business-profiles";
  }

  function startDevSession() {
    document.cookie = "bacc_dev_admin=true; path=/; max-age=86400; samesite=lax";
    window.location.href = "/admin";
  }

  return (
    <main className="auth-surface">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <section>
          <div className="flex flex-col items-start gap-4">
            <Link href="/" aria-label="CapriLinks home">
              <BrandLogo variant="primary" size="lg" />
            </Link>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#c7a15d]/30 bg-[#c7a15d]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#d8b46f]">
              <LockKeyhole className="h-3 w-3" aria-hidden />
              Internal Access Only
            </div>
          </div>
          <h1 className="mt-8 max-w-xl text-4xl font-medium uppercase leading-[0.94] tracking-[-0.055em] text-[#f5f5f1] sm:text-5xl">
            Platform operations for CapriLinks.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-[#7d7469]">
            This console is restricted to authorized platform operations, support, billing, and administrative staff.
          </p>
        </section>

        <Card className="border-[#c7a15d]/20 bg-[#0a0907] shadow-2xl shadow-black/40">
          <CardHeader>
            <CardTitle className="text-[#f4efe7]">Admin Login</CardTitle>
            <CardDescription className="text-[#7d7469]">Use your internal platform account.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <label className="text-sm font-medium text-[#b8afa2]" htmlFor="admin-email">Email</label>
                <Input
                  id="admin-email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  required
                  className="border-[#c7a15d]/15 bg-[#080705] text-[#f4efe7] placeholder:text-[#6b6256] focus-visible:ring-[#c7a15d]/40"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-[#b8afa2]" htmlFor="admin-password">Password</label>
                <Input
                  id="admin-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  type="password"
                  required
                  className="border-[#c7a15d]/15 bg-[#080705] text-[#f4efe7] placeholder:text-[#6b6256] focus-visible:ring-[#c7a15d]/40"
                />
              </div>
              <Button
                disabled={pending}
                className="w-full bg-[#d8b46f] text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050505] hover:bg-[#c7a15d]"
                type="submit"
              >
                {pending ? "Checking access..." : "Continue to Admin Portal"}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
              {message && (
                <p className="rounded border border-red-900/40 bg-red-950/30 p-3 text-sm text-red-300">{message}</p>
              )}
              {devModeEnabled && (
                <Button
                  onClick={startDevSession}
                  className="w-full border-[#c7a15d]/20 text-[#b8afa2] hover:border-[#c7a15d]/40 hover:text-[#f4efe7]"
                  variant="outline"
                  type="button"
                >
                  Open Local Admin Demo
                </Button>
              )}
            </form>
            <div className="mt-5 flex items-center justify-between border-t border-[#c7a15d]/10 pt-4 text-xs">
              <Link href="/" className="text-[#5d554b] hover:text-[#b8afa2]">Public website</Link>
              <Link href="/login" className="text-[#5d554b] hover:text-[#b8afa2]">Customer login</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
