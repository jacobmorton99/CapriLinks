"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BarChart2,
  Bot,
  Building2,
  CreditCard,
  FileCheck2,
  HeartPulse,
  Headset,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquareText,
  Receipt,
  Shield,
  UsersRound,
  Zap
} from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const NAV_ICONS: Record<string, LucideIcon> = {
  "/admin/business-profiles":   FileCheck2,
  "/admin/activations":         Zap,
  "/admin/organizations":       Building2,
  "/admin/locations":           MapPin,
  "/admin/users":               UsersRound,
  "/admin/subscriptions":       CreditCard,
  "/admin/billing":             Receipt,
  "/admin/support":             Headset,
  "/admin/reliability-reviews": Shield,
  "/admin/communications":      MessageSquareText,
  "/admin/ai-front-desk":       Bot,
  "/admin/platform-health":     Activity,
  "/admin/customer-health":     HeartPulse,
  "/admin/analytics":           BarChart2
};

const NAV_GROUPS = [
  { label: "Operations", hrefs: ["/admin/business-profiles", "/admin/activations"] },
  { label: "Tenants",    hrefs: ["/admin/organizations", "/admin/locations", "/admin/users", "/admin/subscriptions", "/admin/billing"] },
  { label: "Support",    hrefs: ["/admin/support", "/admin/reliability-reviews", "/admin/communications"] },
  { label: "Technical",  hrefs: ["/admin/ai-front-desk"] },
  { label: "Analytics",  hrefs: ["/admin/platform-health", "/admin/customer-health", "/admin/analytics"] }
];

export function AdminShell({
  children,
  navigation
}: {
  children: React.ReactNode;
  navigation: Array<{ href: string; label: string }>;
}) {
  const pathname = usePathname();

  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  const allNav = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard as LucideIcon },
    ...navigation.map((item) => ({ ...item, icon: (NAV_ICONS[item.href] ?? FileCheck2) as LucideIcon }))
  ];
  const navByHref = Object.fromEntries(allNav.map((item) => [item.href, item]));
  const overviewItem = allNav[0];

  function NavItem({ item }: { item: typeof allNav[number] }) {
    const Icon = item.icon;
    const active =
      pathname === item.href ||
      (item.href !== "/admin" && pathname.startsWith(item.href + "/")) ||
      (item.href !== "/admin" && pathname === item.href);
    return (
      <Link
        href={item.href}
        className={cn(
          "relative flex h-9 items-center gap-3 rounded-md px-3 text-sm font-medium text-[#7d7469] transition-colors hover:bg-white/[0.06] hover:text-[#d8d0c2]",
          active && "bg-white/[0.09] text-[#f4efe7]"
        )}
      >
        {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r-full bg-[#c7a15d]" aria-hidden />}
        <Icon className="h-4 w-4 shrink-0" aria-hidden />
        {item.label}
      </Link>
    );
  }

  return (
    <div className="admin-portal-bg min-h-screen">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-[#c7a15d]/10 bg-[#050505] text-[#f4efe7] lg:flex lg:flex-col">
        {/* Header */}
        <div className="border-b border-[#c7a15d]/10 p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div>
                <BrandLogo size="sm" textClassName="text-sm" />
                <p className="mt-0.5 text-xs text-[#5d554b]">Internal console</p>
              </div>
            </div>
            <Badge className="shrink-0 border-[#c7a15d]/30 bg-[#c7a15d]/10 text-[10px] text-[#d8b46f]">
              Internal
            </Badge>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3">
          {/* Overview — always first, ungrouped */}
          <div className="px-2">
            <NavItem item={overviewItem} />
          </div>

          {/* Capability-gated groups */}
          {NAV_GROUPS.map((group) => {
            const items = group.hrefs
              .map((href) => navByHref[href])
              .filter(Boolean) as typeof allNav;
            if (items.length === 0) return null;
            return (
              <div key={group.label} className="mt-5 px-2">
                <p className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3d362e]">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <NavItem key={item.href} item={item} />
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-[#c7a15d]/10 p-4">
          <form action="/auth/logout" method="post">
            <button
              type="submit"
              className="flex w-full items-center gap-2 text-sm text-[#5d554b] transition-colors hover:text-[#d8d0c2]"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Main content — offset by sidebar */}
      <div className="lg:pl-64">
        {/* Brand accent stripe — desktop only */}
        <div className="hidden h-px bg-gradient-to-r from-[#c7a15d]/40 via-[#c7a15d]/15 to-transparent lg:block" aria-hidden />
        <header className="sticky top-0 z-20 border-b border-[#c7a15d]/10 bg-[#050505]/95 text-[#f4efe7] backdrop-blur lg:hidden">
          <div className="flex h-16 items-center justify-between px-4 sm:px-6">
            <div>
              <p className="text-sm font-semibold text-[#f4efe7]">Internal Admin Portal</p>
              <p className="text-xs text-[#8d8377]">Organizations, activations, support, and analytics</p>
            </div>
            <Badge className="border-[#c7a15d]/30 bg-[#c7a15d]/10 text-[#d8b46f]">Restricted</Badge>
          </div>
        </header>
        <main className="portal-content">{children}</main>
      </div>
    </div>
  );
}
