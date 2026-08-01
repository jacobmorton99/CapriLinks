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
    <main className="brand-state-surface flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex items-center justify-center gap-3 text-sm font-semibold text-[#f4efe7]" aria-label="CapriLinks home">
          <BrandLogo variant="primary" size="lg" />
        </Link>
        <Card className="border-[#c7a15d]/20 bg-[#0a0907] text-[#f4efe7] shadow-2xl shadow-black/40">
          <CardHeader>
            <CardTitle className="text-[#f4efe7]">Team invitation</CardTitle>
            <CardDescription className="text-[#7d7469]">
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
                <Button asChild className="w-full bg-[#d8b46f] text-[#050505] hover:bg-[#c7a15d]">
                  <Link href={`/login?next=${encodeURIComponent(returnTo)}`}>Login</Link>
                </Button>
                <Button asChild variant="outline" className="w-full border-[#c7a15d]/20 bg-[#0a0907] text-[#b8afa2] hover:border-[#c7a15d]/40 hover:text-[#f4efe7]">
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
