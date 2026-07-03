import { Cable, Clock } from "lucide-react";

import { PageHeading } from "@/components/page-heading";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function IntegrationsPage() {
  return (
    <div className="page-shell">
      <PageHeading
        title="Integrations"
        description="Third-party connections and data sync for this location."
      />
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
              <Cable className="h-5 w-5 text-slate-600" aria-hidden />
            </div>
            <div>
              <CardTitle>Coming Soon</CardTitle>
              <CardDescription>Integrations are not yet available.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
            <p className="text-sm text-slate-600">
              Third-party integrations (CRM sync, calendar, payments, and more) will be configured
              here. Contact the platform team to discuss integration requirements for this location.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
