import Link from "next/link";

import { BrandLogo } from "@/components/brand-logo";
import { AcceptInvitationForm } from "@/components/accept-invitation-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function InvitationPage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const returnTo = `/invitations/${token}`;

  return (
    <main className="surface-grid flex min-h-screen items-center justify-center bg-[#070b12] px-4 py-10 text-white">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex items-center justify-center gap-3 text-sm font-semibold text-white">
          <BrandLogo size="md" textClassName="text-sm text-white" />
        </Link>
        <Card className="border-white/10 bg-white/[0.045] text-white shadow-2xl shadow-black/30">
          <CardHeader>
            <CardTitle className="text-white">Team invitation</CardTitle>
            <CardDescription className="text-slate-400">
              {user
                ? "Accept this invitation to join the organization."
                : "Sign in or create an account with the email address this invitation was sent to, then return to this link to accept."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {user ? (
              <AcceptInvitationForm token={token} />
            ) : (
              <div className="space-y-3">
                <Button asChild className="w-full bg-cyan-300 text-slate-950 hover:bg-cyan-200">
                  <Link href={`/login?next=${encodeURIComponent(returnTo)}`}>Login</Link>
                </Button>
                <Button asChild variant="outline" className="w-full border-white/15 bg-white/[0.04] text-white">
                  <Link href={`/signup?next=${encodeURIComponent(returnTo)}`}>Create account</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
