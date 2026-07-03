import { BrainCircuit, Clock } from "lucide-react";

import { PageHeading } from "@/components/page-heading";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AiBusinessOperationsPage() {
  return (
    <div className="page-shell">
      <PageHeading
        title="Advanced Operations"
        description="Managed workflow support across your organization's customer work."
      />
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
              <BrainCircuit className="h-5 w-5 text-slate-600" aria-hidden />
            </div>
            <div>
              <CardTitle>Coming Soon</CardTitle>
              <CardDescription>Advanced operations support is being prepared for your organization.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
            <p className="text-sm text-slate-600">
              Advanced operations support is included in your subscription. Our team
              will activate this service for your organization as part of onboarding. This is an
              organization-wide setup - once activated it applies across all your locations.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
