import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-caprilinks",
  display: "swap"
});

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
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
