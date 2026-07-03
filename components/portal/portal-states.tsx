import { AlertTriangle, FileQuestion, Inbox, LockKeyhole, RadioTower } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function PortalLoadingState({ label = "Loading workspace data" }: { label?: string }) {
  return (
    <div className="page-shell" aria-busy="true" aria-label={label}>
      <div className="h-8 w-64 animate-pulse rounded bg-muted" />
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((item) => <div className="h-28 animate-pulse rounded-lg border bg-card" key={item} />)}
      </div>
      <div className="h-80 animate-pulse rounded-lg border bg-card" />
    </div>
  );
}

export function PortalEmptyState({ title, description }: { title: string; description: string }) {
  return (
    <Card className="max-w-2xl">
      <CardContent className="py-10 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
          <Inbox className="h-5 w-5 text-slate-400" aria-hidden />
        </div>
        <p className="mt-3 text-sm font-medium text-slate-700">{title}</p>
        <p className="mt-1 text-sm text-slate-400">{description}</p>
      </CardContent>
    </Card>
  );
}

export function PortalForbiddenState({ title, description }: { title: string; description: string }) {
  return (
    <Card className="max-w-2xl border-amber-200">
      <CardHeader>
        <LockKeyhole className="h-6 w-6 text-amber-700" aria-hidden />
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent><p className="text-sm font-medium text-amber-800">403 - Not entitled</p></CardContent>
    </Card>
  );
}

export function PortalNotFoundState({ title, description }: { title: string; description: string }) {
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <FileQuestion className="h-6 w-6 text-muted-foreground" aria-hidden />
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
    </Card>
  );
}

export function PortalUnavailableState({ title, description }: { title: string; description: string }) {
  return (
    <Card className="max-w-2xl border-amber-200">
      <CardHeader>
        <RadioTower className="h-6 w-6 text-amber-700" aria-hidden />
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
    </Card>
  );
}

export function PortalErrorState({ title, description, retry }: { title: string; description: string; retry: () => void }) {
  return (
    <Card className="max-w-2xl border-red-200">
      <CardHeader>
        <AlertTriangle className="h-6 w-6 text-red-700" aria-hidden />
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent><Button onClick={retry}>Try again</Button></CardContent>
    </Card>
  );
}
