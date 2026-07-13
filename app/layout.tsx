import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "CapriLinks | AI Roles Built Around Your Business",
    template: "%s | CapriLinks"
  },
  description:
    "Approved AI roles for missed-call intake, live reception, lead coordination, and scoped operational follow-through.",
  icons: {
    icon: "/brand/caprilinks-app-icon.svg",
    shortcut: "/brand/caprilinks-app-icon.svg",
    apple: "/brand/caprilinks-app-icon.svg"
  },
  applicationName: "CapriLinks",
  openGraph: {
    type: "website",
    siteName: "CapriLinks",
    title: "CapriLinks | AI Roles Built Around Your Business",
    description:
      "Approved AI roles for missed-call intake, live reception, lead coordination, and scoped operational follow-through."
  },
  twitter: {
    card: "summary",
    title: "CapriLinks | AI Roles Built Around Your Business",
    description:
      "Approved AI roles for missed-call intake, live reception, lead coordination, and scoped operational follow-through."
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
