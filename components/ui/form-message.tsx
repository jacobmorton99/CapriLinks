import { CheckCircle2, Info, OctagonAlert } from "lucide-react";

import { cn } from "@/lib/utils";

const TONE_STYLES = {
  error: "text-destructive",
  success: "text-foreground",
  info: "text-muted-foreground"
} as const;

const TONE_ICON = {
  error: OctagonAlert,
  success: CheckCircle2,
  info: Info
} as const;

/** Restrained, tone-based inline validation/status message — no bright fills. */
export function FormMessage({
  tone,
  children,
  className
}: {
  tone: "error" | "success" | "info";
  children: React.ReactNode;
  className?: string;
}) {
  const Icon = TONE_ICON[tone];
  return (
    <p className={cn("flex items-start gap-1.5 text-xs leading-5", TONE_STYLES[tone], className)}>
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      {children}
    </p>
  );
}
