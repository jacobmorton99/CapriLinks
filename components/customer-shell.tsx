"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Building2,
  ClipboardCheck,
  CreditCard,
  Headset,
  LayoutDashboard,
  ListTodo,
  LogOut,
  MapPin,
  MessageSquareText,
  Settings,
  UsersRound
} from "lucide-react";

import { selectWorkspaceAction } from "@/app/actions/workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CustomerAccess } from "@/lib/access/customer-gate";
import type { WorkspaceOption } from "@/lib/workspace";

// Routes that require an active/past_due subscription.
const PRODUCT_ROUTES = new Set([
  "/dashboard",
  "/leads",
  "/tasks",
  "/communication-hub",
  "/ai-front-desk"
]);

const ALL_NAV_ITEMS = [
  { href: "/dashboard",           label: "Overview",         icon: LayoutDashboard },
  { href: "/leads",               label: "Leads",            icon: UsersRound },
  { href: "/tasks",               label: "Tasks",            icon: ListTodo },
  { href: "/communication-hub",   label: "Messages",         icon: MessageSquareText },
  { href: "/ai-front-desk",       label: "Customer Answering", icon: Headset },
  { href: "/business-ai-profile", label: "Business AI Profile", icon: Building2 },
  { href: "/activation",          label: "Standard Activation", icon: ClipboardCheck },
  { href: "/notifications",       label: "Notifications",    icon: Bell },
  { href: "/settings",            label: "Settings",         icon: Settings },
  { href: "/billing",             label: "Billing",          icon: CreditCard }
];

const NAV_GROUPS = [
  { label: null as string | null, hrefs: ["/dashboard", "/leads", "/tasks"] },
  { label: "Customer Work",       hrefs: ["/communication-hub", "/ai-front-desk"] },
  { label: "Managed Setup",       hrefs: ["/business-ai-profile", "/activation"] },
  { label: "Account",             hrefs: ["/notifications", "/settings", "/billing"] }
];

const packageLabels: Record<string, string> = {
  communication_hub:      "Standard",
  ai_front_desk:          "Standard",
  ai_business_operations: "Pro+"
};

export function CustomerShell({
  children,
  workspace,
  access,
  unreviewedCount = 0
}: {
  children: React.ReactNode;
  workspace: { workspaces: WorkspaceOption[]; current: WorkspaceOption };
  access: CustomerAccess;
  unreviewedCount?: number;
}) {
  const pathname = usePathname();
  const { current, workspaces } = workspace;
  const packageName = current.planCode ? packageLabels[current.planCode] ?? current.planCode : "No package";

  const productUnlocked = access.level === "active" || access.level === "past_due";
  const navItems = ALL_NAV_ITEMS.filter(
    (item) => !PRODUCT_ROUTES.has(item.href) || productUnlocked
  );
  const navByHref = Object.fromEntries(navItems.map((item) => [item.href, item]));

  function NavLink({ item }: { item: (typeof ALL_NAV_ITEMS)[number] }) {
    const Icon = item.icon;
    const active = pathname === item.href;
    const showBadge = item.href === "/notifications" && unreviewedCount > 0;
    const badgeLabel = unreviewedCount > 99 ? "99+" : String(unreviewedCount);

    return (
      <Link
        href={item.href}
        className={cn(
          "relative flex h-9 items-center gap-3 rounded-md px-3 text-sm font-medium text-[#7d7469] transition-colors hover:bg-white/[0.06] hover:text-[#d8d0c2]",
          active && "bg-white/[0.09] text-[#f4efe7]"
        )}
      >
        {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r-full bg-[#c7a15d]" aria-hidden />}
        <span className="relative shrink-0">
          <Icon className="h-4 w-4" aria-hidden />
          {showBadge && (
            <span className="absolute -right-1 -top-1 h-2 w-2 animate-pulse rounded-full bg-[#c7a15d] ring-1 ring-[#050505]" aria-hidden />
          )}
        </span>
        {item.label}
        {showBadge && (
          <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c7a15d] px-1 text-xs font-semibold text-[#050505]">
            {badgeLabel}
          </span>
        )}
      </Link>
    );
  }

  function MobileNavLink({ item }: { item: (typeof ALL_NAV_ITEMS)[number] }) {
    const Icon = item.icon;
    const active = pathname === item.href;
    const showBadge = item.href === "/notifications" && unreviewedCount > 0;
    const badgeLabel = unreviewedCount > 99 ? "99+" : String(unreviewedCount);

    return (
      <Link
        href={item.href}
        className={cn(
          "flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-[#7d7469]",
          active && "bg-[#0a0907] text-[#f4efe7]"
        )}
      >
        <Icon className="h-4 w-4" aria-hidden />
        {item.label}
        {showBadge && (
          <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c7a15d] px-1 text-[10px] font-semibold text-[#050505]">
            {badgeLabel}
          </span>
        )}
      </Link>
    );
  }

  return (
    <div className="portal-bg min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-[#c7a15d]/10 bg-[#050505] text-[#f4efe7] lg:flex lg:flex-col">
        <div className="border-b border-[#c7a15d]/10 p-5">
          <div className="flex items-center gap-3">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#c7a15d] text-[#c7a15d]">
              <span className="font-serif text-2xl leading-none">C</span>
              <span className="absolute right-[-3px] top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-[#c7a15d]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#f4efe7]">{current.organizationName}</p>
              <p className="text-xs text-[#5d554b]">{packageName}</p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 text-xs text-[#5d554b]">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden />
              <span className="truncate">{current.locationName}</span>
            </div>
            <Badge variant="outline" className="shrink-0 border-[#c7a15d]/20 text-[10px] text-[#7d7469]">
              {current.role}
            </Badge>
          </div>

          {workspaces.length > 1 && (
            <form action={selectWorkspaceAction} className="mt-3 flex gap-1.5">
              <select
                name="location_id"
                defaultValue={current.locationId}
                className="h-8 min-w-0 flex-1 rounded-md border border-[#c7a15d]/15 bg-[#0a0907] px-2 text-xs text-[#f4efe7]"
              >
                {workspaces.map((option) => (
                  <option key={option.locationId} value={option.locationId}>
                    {option.locationName}
                  </option>
                ))}
              </select>
              <Button
                type="submit"
                size="sm"
                className="h-8 border border-[#c7a15d]/15 bg-[#0a0907] px-2.5 text-xs text-[#f4efe7] hover:bg-[#c7a15d]/10"
              >
                Switch
              </Button>
            </form>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto py-3">
          {NAV_GROUPS.map((group, gi) => {
            const items = group.hrefs
              .map((href) => navByHref[href])
              .filter(Boolean) as (typeof ALL_NAV_ITEMS)[number][];
            if (items.length === 0) return null;
            return (
              <div key={gi} className={cn("px-2", gi > 0 && "mt-5")}>
                {group.label && (
                  <p className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3d362e]">
                    {group.label}
                  </p>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <NavLink key={item.href} item={item} />
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-[#c7a15d]/10 p-4">
          <form action="/auth/logout" method="post">
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="w-full border-[#c7a15d]/15 bg-[#0a0907] text-[#7d7469] hover:bg-[#c7a15d]/10 hover:text-[#f4efe7]"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Sign out
            </Button>
          </form>
        </div>
      </aside>

      <div className="lg:pl-64">
        <div className="hidden h-px bg-gradient-to-r from-[#c7a15d]/50 via-[#c7a15d]/20 to-transparent lg:block" aria-hidden />
        <header className="sticky top-0 z-20 border-b border-[#c7a15d]/10 bg-[#050505]/95 backdrop-blur lg:hidden">
          <div className="flex min-h-16 items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#c7a15d] text-[#c7a15d]">
                <span className="font-serif text-xl leading-none">C</span>
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#f4efe7]">{current.organizationName}</p>
                <p className="truncate text-xs text-[#5d554b]">{current.locationName}</p>
              </div>
            </div>
            <Badge variant="outline" className="border-[#c7a15d]/20 text-[10px] text-[#7d7469]">{current.role}</Badge>
          </div>
          {workspaces.length > 1 && (
            <form action={selectWorkspaceAction} className="flex gap-2 border-t border-[#c7a15d]/10 px-3 py-2">
              <select
                name="location_id"
                defaultValue={current.locationId}
                aria-label="Workspace location"
                className="h-9 min-w-0 flex-1 rounded-md border border-[#c7a15d]/15 bg-[#0a0907] px-2 text-sm text-[#f4efe7]"
              >
                {workspaces.map((option) => (
                  <option key={option.locationId} value={option.locationId}>
                    {option.organizationName} - {option.locationName}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm" className="border border-[#c7a15d]/15 bg-[#0a0907] text-[#f4efe7] hover:bg-[#c7a15d]/10">Switch</Button>
            </form>
          )}
          <nav className="flex flex-wrap gap-1 border-t border-[#c7a15d]/10 px-3 py-2">
            {navItems.map((item) => (
              <MobileNavLink key={item.href} item={item} />
            ))}
          </nav>
        </header>
        <main className="portal-content">{children}</main>
      </div>
    </div>
  );
}
