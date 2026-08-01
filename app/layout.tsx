import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

/**
 * Inter is the single CapriLinks typeface.
 *
 * The approved brand board (docs/brand/caprilinks-logo-presentation-board.png)
 * is entirely sans-serif: a light-weight, widely-tracked geometric wordmark on
 * black with gold. It authorizes no serif anywhere in the identity, so display
 * hierarchy is built from weight, size, and letter-spacing rather than a second
 * family. --font-serif is mapped to the same stack so any legacy `font-serif`
 * class renders as Inter instead of leaking a Georgia fallback.
 */
const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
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
    <html lang="en" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
