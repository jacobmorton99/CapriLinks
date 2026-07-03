import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CapriLinks",
  description: "A business operating system for communication, leads, and operations support."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
