"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BarChart2,
  Bot,
  Boxes,
  Building2,
  CreditCard,
  FileCheck2,
  FlaskConical,
  HeartPulse,
  Headset,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquareText,
  Receipt,
  ShieldCheck,
  Shield,
  UsersRound,
  Zap,
  X
} from "lucide-react";

import { CapriLinksHorizontalLogo } from "@/components/brand/CapriLinksHorizontalLogo";
import { CapriLinksSymbolLogo } from "@/components/brand/CapriLinksSymbolLogo";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const NAV_ICONS: Record<string, LucideIcon> = {
  "/admin/business-profiles":   FileCheck2,
  "/admin/profile-review-agent": ShieldCheck,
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
  "/admin/workers":             Boxes,
  "/admin/role-lab":            FlaskConical,
  "/admin/platform-health":     Activity,
  "/admin/customer-health":     HeartPulse,
  "/admin/analytics":           BarChart2
};

const NAV_GROUPS = [
  { label: "Operations", hrefs: ["/admin/business-profiles", "/admin/profile-review-agent", "/admin/activations"] },
  { label: "AI Workers", hrefs: ["/admin/workers", "/admin/role-lab"] },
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
  const [mobileOpen, setMobileOpen] = useState(false);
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
        aria-current={active ? "page" : undefined}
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
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-[#c7a15d]/10 bg-black text-[#f4efe7] lg:flex lg:flex-col">
        {/* Header */}
        <div className="border-b border-[#c7a15d]/10 p-5">
          <Link href="/" className="block w-40 overflow-hidden rounded-lg" aria-label="CapriLinks home">
            <CapriLinksHorizontalLogo presentation="navigation" />
          </Link>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#232323] pt-3">
            <p className="text-xs text-[#716d66]">Internal console</p>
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
                <p className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#857c6d]">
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
        <header className="sticky top-0 z-20 border-b border-[#232323] bg-black/95 text-[#f5f5f1] backdrop-blur lg:hidden">
          <div className="flex h-16 items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <Link href="/" className="block w-10 shrink-0" aria-label="CapriLinks home">
                <CapriLinksSymbolLogo />
              </Link>
              <div>
                <p className="text-sm font-semibold text-[#f5f5f1]">Internal Admin Portal</p>
                <p className="text-xs text-[#716d66]">Restricted operations console</p>
              </div>
            </div>
            <button type="button" onClick={() => setMobileOpen((open) => !open)} className="grid h-10 w-10 place-items-center rounded-full border border-[#35312c] text-[#f5f5f1] hover:border-[#d8b15d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd18d]" aria-label={mobileOpen ? "Close admin navigation" : "Open admin navigation"} aria-expanded={mobileOpen}>
              {mobileOpen ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
            </button>
          </div>
        </header>
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button type="button" className="absolute inset-0 bg-black/70" onClick={() => setMobileOpen(false)} aria-label="Close admin navigation" />
            <aside className="absolute inset-y-0 right-0 flex w-[min(22rem,88vw)] flex-col border-l border-[#35312c] bg-[#0b0b09] shadow-2xl shadow-black">
              <div className="flex items-center justify-between border-b border-[#232323] p-4">
                <div>
                  <Link href="/" className="block w-36 overflow-hidden rounded-lg" aria-label="CapriLinks home" onClick={() => setMobileOpen(false)}>
                    <CapriLinksHorizontalLogo presentation="navigation" />
                  </Link>
                  <p className="mt-2 text-xs text-[#716d66]">Internal console</p>
                </div>
                <button type="button" onClick={() => setMobileOpen(false)} className="grid h-9 w-9 place-items-center rounded-full border border-[#35312c] text-[#f5f5f1]" aria-label="Close admin navigation"><X className="h-4 w-4" aria-hidden /></button>
              </div>
              <div className="border-b border-[#232323] p-4"><Badge className="border-[#d8b15d]/30 bg-[#d8b15d]/10 text-[#efd18d]">Restricted</Badge><p className="mt-3 text-xs leading-5 text-[#716d66]">Organizations, activations, support, reliability, and analytics.</p></div>
              <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Admin portal">
                {allNav.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href + "/"));
                  return <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} aria-current={active ? "page" : undefined} className={cn("flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#a29f98] hover:bg-[#d8b15d]/10 hover:text-[#f5f5f1]", active && "bg-[#d8b15d]/10 text-[#efd18d]")}><Icon className="h-4 w-4" aria-hidden />{item.label}</Link>;
                })}
              </nav>
              <form action="/auth/logout" method="post" className="border-t border-[#232323] p-4"><button type="submit" className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#35312c] text-sm text-[#a29f98] hover:border-[#d8b15d] hover:text-[#f5f5f1]"><LogOut className="h-4 w-4" aria-hidden />Sign out</button></form>
            </aside>
          </div>
        ) : null}
        <main className="portal-content">{children}</main>
      </div>
    </div>
  );
}
