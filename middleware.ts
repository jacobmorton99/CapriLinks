import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

import { getRequiredAdminCapability, platformRolesForAdminCapability } from "@/lib/auth/admin-permissions";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAdminLogin = pathname === "/admin/login";
  const isOnboarding = pathname === "/onboarding";
  const legacyCustomerRoutes = [
    "/activation",
    "/ai-business-operations",
    "/ai-front-desk",
    "/billing",
    "/business-ai-profile",
    "/communication-hub",
    "/integrations",
    "/leads",
    "/notifications",
    "/reports",
    "/settings",
    "/support",
    "/tasks"
  ];
  const isCustomerRoute =
    isOnboarding ||
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    legacyCustomerRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));

  let response = NextResponse.next({
    request
  });

  if (isAdminLogin) {
    return response;
  }

  if (isAdminRoute) {
    const devAdminEnabled = process.env.BACC_ENABLE_DEV_ADMIN === "true" && process.env.NODE_ENV !== "production";
    const hasDevAdminSession = request.cookies.get("bacc_dev_admin")?.value === "true";

    if (devAdminEnabled && hasDevAdminSession) {
      return response;
    }

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
  }

  if (isCustomerRoute) {
    const devCustomerEnabled = process.env.BACC_ENABLE_DEV_CUSTOMER === "true" && process.env.NODE_ENV !== "production";
    const hasDevCustomerSession = request.cookies.get("bacc_dev_customer")?.value === "true";

    if (devCustomerEnabled && hasDevCustomerSession) {
      return response;
    }

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        }
      }
    }
  );

  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (isCustomerRoute && !user) {
    // Unauthenticated visitors hitting /onboarding should be prompted to sign up
    const dest = isOnboarding
      ? new URL("/signup?next=/onboarding", request.url)
      : new URL("/login", request.url);
    return NextResponse.redirect(dest);
  }

  if (isAdminRoute) {
    if (!user) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }

    const requiredCapability = getRequiredAdminCapability(pathname);
    const requiredPlatformRoles = requiredCapability
      ? platformRolesForAdminCapability(requiredCapability)
      : ["platform_admin", "operations", "support", "billing_admin", "analyst"] as const;
    const { data: hasPlatformAccess, error: platformRoleError } = requiredCapability
      ? await supabase.rpc("has_admin_capability", { required_capability: requiredCapability })
      : await supabase.rpc("has_platform_role", { allowed_roles: [...requiredPlatformRoles] });

    let verifiedPlatformAccess = Boolean(hasPlatformAccess);
    if (platformRoleError && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const platformClient = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        { cookies: { getAll: () => [], setAll: () => undefined } }
      );
      const { data: assignedRole } = await platformClient
        .from("user_platform_roles")
        .select("role")
        .eq("user_id", user.id)
        .in("role", [...requiredPlatformRoles])
        .limit(1)
        .maybeSingle();
      verifiedPlatformAccess = Boolean(assignedRole);
    }

    if (!verifiedPlatformAccess) {
      return NextResponse.redirect(new URL("/forbidden", request.url));
    }
  }

  if (isCustomerRoute && user) {
    const { data: membership } = (await supabase
      .from("organization_memberships")
      .select("id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .limit(1)
      .maybeSingle()) as { data: { id: string } | null };

    if (!membership && !isOnboarding) {
      return NextResponse.redirect(new URL("/onboarding", request.url));
    }

    if (membership && isOnboarding) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"]
};
