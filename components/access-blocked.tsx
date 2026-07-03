import { AlertCircle, CreditCard, Lock } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { BlockedLevel } from "@/lib/access/customer-gate";

const config: Record<BlockedLevel, { title: string; description: string; detail: string }> = {
  suspended: {
    title: "Account Suspended",
    description: "Your subscription has been suspended due to an outstanding payment.",
    detail:
      "All services are paused while the account is suspended. Your data and configuration are preserved. Once the outstanding balance is resolved, the platform team will reactivate your account."
  },
  cancelled: {
    title: "Subscription Cancelled",
    description: "Your subscription has been cancelled.",
    detail:
      "Access to the platform has ended. Contact the platform team if you'd like to restart your subscription."
  },
  expired: {
    title: "Subscription Expired",
    description: "Your subscription period has ended.",
    detail:
      "Your subscription has expired and has not been renewed. Contact the platform team to discuss renewal options."
  }
};

export function AccessBlocked({ level }: { level: BlockedLevel }) {
  const { title, description, detail } = config[level];

  return (
    <div className="page-shell">
      <Card className="border-red-100">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50">
              <Lock className="h-5 w-5 text-red-500" aria-hidden />
            </div>
            <div>
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">{detail}</p>

          <div className="rounded-lg border border-amber-100 bg-amber-50 p-4">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
              <p className="text-sm text-amber-800">
                If you believe this is an error, please contact the platform team or check your billing
                status below.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild>
              <Link href="/billing">
                <CreditCard className="h-4 w-4" aria-hidden />
                View billing
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/activation">View account status</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
