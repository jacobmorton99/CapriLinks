"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  Building2,
  ClipboardCheck,
  CreditCard,
  Gauge,
  Headset,
  LayoutDashboard,
  ListTodo,
  LogOut,
  MapPin,
  Menu,
  MessageSquareText,
  Settings,
  UsersRound,
  UserRoundCog,
  X
} from "lucide-react";

import { selectWorkspaceAction } from "@/app/actions/workspace";
import { CapriLinksHorizontalLogo } from "@/components/brand/CapriLinksHorizontalLogo";
import { CapriLinksSymbolLogo } from "@/components/brand/CapriLinksSymbolLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CustomerAccess } from "@/lib/access/customer-gate";
import { packageNameFromPlanCode, planSlugFromCode } from "@/lib/package-identity";
import type { WorkspaceOption } from "@/lib/workspace";

// Routes that require an active/past_due subscription AND a live activation.
const PRODUCT_ROUTES = new Set([
  "/dashboard",
  "/my-ai-workers",
  "/leads",
  "/tasks",
  "/communication-hub",
  "/ai-front-desk",
  "/usage",
  // Notifications and Settings are product surfaces too: neither has anything
  // meaningful to show before this location's activation is live, so both stay
  // gated rather than presenting empty shells during setup.
  "/notifications",
  "/settings"
]);

const ALL_NAV_ITEMS = [
  { href: "/dashboard",           label: "Overview",         icon: LayoutDashboard },
  { href: "/my-ai-workers",       label: "My AI Workers",    icon: UserRoundCog },
  { href: "/leads",               label: "Leads",            icon: UsersRound },
  { href: "/tasks",               label: "Tasks",            icon: ListTodo, packages: ["pro", "enterprise"] },
  { href: "/communication-hub",   label: "Messages",         icon: MessageSquareText },
  { href: "/ai-front-desk",       label: "AI Receptionist",  icon: Headset, packages: ["pro", "enterprise"] },
  { href: "/business-ai-profile", label: "Teach Your AI",      icon: Building2 },
  { href: "/activation",          label: "Managed Activation", icon: ClipboardCheck },
  { href: "/usage",               label: "Usage",            icon: Gauge },
  { href: "/notifications",       label: "Notifications",    icon: Bell },
  { href: "/settings",            label: "Settings",         icon: Settings },
  { href: "/billing",             label: "Billing",          icon: CreditCard }
];

const NAV_GROUPS = [
  { label: null as string | null, hrefs: ["/dashboard", "/my-ai-workers", "/leads", "/tasks"] },
  { label: "Customer Work",       hrefs: ["/communication-hub", "/ai-front-desk"] },
  { label: "Managed Setup",       hrefs: ["/business-ai-profile", "/activation"] },
  { label: "Account",             hrefs: ["/notifications", "/usage", "/settings", "/billing"] }
];

export function CustomerShell({
  children,
  workspace,
  access,
  activationLive,
  unreviewedCount = 0
}: {
  children: React.ReactNode;
  workspace: { workspaces: WorkspaceOption[]; current: WorkspaceOption };
  access: CustomerAccess;
  /**
   * Product surfaces stay locked until this location's activation is actually
   * live. A paid subscription alone is not enough -- configuration, testing,
   * verification, and customer approval must complete first.
   */
  activationLive: boolean;
  unreviewedCount?: number;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const { current, workspaces } = workspace;
  const packageSlug = planSlugFromCode(current.planCode);
  const packageName = current.planCode ? packageNameFromPlanCode(current.planCode, "Package pending review") : "No package";

  const productUnlocked =
    activationLive && (access.level === "active" || access.level === "past_due");
  const navItems = ALL_NAV_ITEMS.filter((item) => {
    const packages = "packages" in item ? item.packages : undefined;
    return (!PRODUCT_ROUTES.has(item.href) || productUnlocked)
      && (!packages || (packageSlug !== null && packages.includes(packageSlug)));
  });
  const navByHref = Object.fromEntries(navItems.map((item) => [item.href, item]));

  function NavLink({ item }: { item: (typeof ALL_NAV_ITEMS)[number] }) {
    const Icon = item.icon;
    const active = pathname === item.href;
    const showBadge = item.href === "/notifications" && unreviewedCount > 0;
    const badgeLabel = unreviewedCount > 99 ? "99+" : String(unreviewedCount);

    return (
      <Link
        href={item.href}
        onClick={() => setMobileOpen(false)}
        aria-current={active ? "page" : undefined}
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
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#a29f98] hover:bg-[#d8b15d]/10 hover:text-[#f5f5f1]",
          active && "bg-[#d8b15d]/10 text-[#efd18d]"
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
          <div className="w-36"><CapriLinksHorizontalLogo presentation="navigation" /></div>
          <div className="mt-5 min-w-0 border-t border-[#232323] pt-4">
            <p className="truncate text-sm font-semibold text-[#f5f5f1]">{current.organizationName}</p>
            <p className="mt-1 text-xs text-[#716d66]">{packageName}</p>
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
        <header className="sticky top-0 z-20 border-b border-[#232323] bg-[#060606]/95 backdrop-blur lg:hidden">
          <div className="flex min-h-16 items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="w-9 shrink-0"><CapriLinksSymbolLogo /></div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#f4efe7]">{current.organizationName}</p>
                <p className="truncate text-xs text-[#5d554b]">{current.locationName}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              className="grid h-10 w-10 place-items-center rounded-full border border-[#35312c] text-[#f5f5f1] hover:border-[#d8b15d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]"
              aria-label={mobileOpen ? "Close portal navigation" : "Open portal navigation"}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
            </button>
          </div>
        </header>
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button type="button" className="absolute inset-0 bg-black/70" onClick={() => setMobileOpen(false)} aria-label="Close portal navigation" />
            <aside className="absolute inset-y-0 right-0 flex w-[min(22rem,88vw)] flex-col border-l border-[#35312c] bg-[#090909] shadow-2xl shadow-black">
              <div className="flex items-center justify-between border-b border-[#232323] p-4">
                <div className="w-36"><CapriLinksHorizontalLogo presentation="navigation" /></div>
                <button type="button" onClick={() => setMobileOpen(false)} className="grid h-9 w-9 place-items-center rounded-full border border-[#35312c] text-[#f5f5f1]" aria-label="Close portal navigation"><X className="h-4 w-4" aria-hidden /></button>
              </div>
              <div className="border-b border-[#232323] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{current.organizationName}</p><p className="mt-1 truncate text-xs text-[#716d66]">{current.locationName} · {packageName}</p></div>
                  <Badge variant="outline" className="border-[#35312c] text-[10px] text-[#a29f98]">{current.role}</Badge>
                </div>
                {workspaces.length > 1 ? (
                  <form action={selectWorkspaceAction} className="mt-4 flex gap-2">
                    <select name="location_id" defaultValue={current.locationId} aria-label="Workspace location" className="h-10 min-w-0 flex-1 rounded-lg border border-[#35312c] bg-[#0d0d0d] px-2 text-sm text-[#f5f5f1]">
                      {workspaces.map((option) => <option key={option.locationId} value={option.locationId}>{option.organizationName} - {option.locationName}</option>)}
                    </select>
                    <Button type="submit" size="sm" variant="outline" className="h-10">Switch</Button>
                  </form>
                ) : null}
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Customer portal">
                {navItems.map((item) => <MobileNavLink key={item.href} item={item} />)}
              </nav>
              <form action="/auth/logout" method="post" className="border-t border-[#232323] p-4">
                <Button type="submit" variant="outline" className="w-full"><LogOut className="h-4 w-4" aria-hidden />Sign out</Button>
              </form>
            </aside>
          </div>
        ) : null}
        <main className="portal-content">{children}</main>
      </div>
    </div>
  );
}
