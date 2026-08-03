import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const serif = Fraunces({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
  axes: ["opsz", "SOFT", "WONK"]
});

export const metadata: Metadata = {
  title: {
    default: "CapriLinks | AI Roles Built Around Your Business",
    template: "%s | CapriLinks"
  },
  description:
    "Approved AI roles for missed-call intake, live reception, lead coordination, and scoped operational follow-through.",
  icons: {
    icon: "/brand/caprilinks-symbol-official.png",
    shortcut: "/brand/caprilinks-symbol-official.png",
    apple: "/brand/caprilinks-symbol-official.png"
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
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
