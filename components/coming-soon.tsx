import Link from "next/link";

import { BrandLogo } from "@/components/brand-logo";

export function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#050505] px-6 text-center text-[#f4efe7]">
      <Link href="/" className="mb-8 flex items-center">
        <BrandLogo size="md" />
      </Link>
      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#c7a15d]">Coming Soon</p>
      <h1 className="mt-5 max-w-md font-serif text-3xl font-semibold leading-tight sm:text-4xl">{title}</h1>
      <p className="mt-4 max-w-sm text-sm leading-6 text-[#b8afa2]">{description}</p>
      <Link
        href="/"
        className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-[#d8b46f] hover:text-[#c7a15d]"
      >
        Back to homepage
      </Link>
    </div>
  );
}
