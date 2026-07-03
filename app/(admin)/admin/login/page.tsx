import { AdminLoginForm } from "@/components/admin-login-form";

export default function AdminLoginPage() {
  const devModeEnabled = process.env.BACC_ENABLE_DEV_ADMIN === "true" && process.env.NODE_ENV !== "production";
  return <AdminLoginForm devModeEnabled={devModeEnabled} />;
}
