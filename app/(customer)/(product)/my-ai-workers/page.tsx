import { Bot } from "lucide-react";

import { PortalPageHeader } from "@/components/portal-page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { WorkerAvailabilityBadge } from "@/components/worker-availability-badge";
import { getCustomerWorkersView } from "@/lib/workers/queries";

export default async function MyAiWorkersPage() {
  const view = await getCustomerWorkersView();
  const workers = view.workers;

  return (
    <>
      <PortalPageHeader title="My AI Workers" description="See who is responsible, what each Worker does, its status, and the next clear action." />
      <div className="page-shell-body">
        {workers.length === 0 ? (
          <p className="text-sm text-muted-foreground">Workers for your plan will appear here as they become available.</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {workers.map((worker) => (
                <Card key={worker.roleId} className="flex h-full flex-col overflow-hidden">
                  <CardHeader className="gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#c7a15d]/10 text-[#c7a15d]"><Bot className="h-5 w-5" /></div>
                      <div className="min-w-0">
                        <CardTitle>{worker.publicTitle}</CardTitle>
                        <CardDescription className="mt-1 max-w-xl leading-6">
                          {worker.ownershipStatement}
                        </CardDescription>
                        <p className="mt-2 text-xs leading-5 text-muted-foreground">{worker.publicClaim}</p>
                      </div>
                    </div>
                    <div className="border-t border-border pt-4">
                      <WorkerAvailabilityBadge state={worker.availabilityState} />
                    </div>
                  </CardHeader>
                </Card>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
