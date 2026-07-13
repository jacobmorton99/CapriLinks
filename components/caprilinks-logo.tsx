import { useId } from "react";

import { cn } from "@/lib/utils";

export type CapriLinksLogoVariant =
  | "primary"
  | "horizontal"
  | "app-icon"
  | "filled-icon"
  | "outline-icon"
  | "circle-icon"
  | "minimal"
  | "monochrome";

export type CapriLinksLogoTone = "gold" | "white" | "gray" | "black";
export type CapriLinksLogoSize = "sm" | "md" | "lg" | "xl";

const SIZE = {
  sm: { mark: "h-7 w-7", wordmark: "text-[0.68rem]", tagline: "text-[0.36rem]" },
  md: { mark: "h-9 w-9", wordmark: "text-sm", tagline: "text-[0.42rem]" },
  lg: { mark: "h-12 w-12", wordmark: "text-lg", tagline: "text-[0.5rem]" },
  xl: { mark: "h-24 w-24", wordmark: "text-3xl sm:text-4xl", tagline: "text-[0.58rem] sm:text-[0.66rem]" }
} as const;

const TONE = {
  gold: "#d8b15d",
  white: "#f5f5f1",
  gray: "#716d66",
  black: "#060606"
} as const;

function CapriLinksSymbol({
  tone = "gold",
  className,
  cutout,
  title
}: {
  tone?: CapriLinksLogoTone;
  className?: string;
  cutout?: string;
  title?: string;
}) {
  const gradientId = `caprilinks-gold-${useId().replaceAll(":", "")}`;
  const stroke = tone === "gold" ? `url(#${gradientId})` : TONE[tone];
  const cutoutColor = cutout ?? (tone === "black" ? "#ffffff" : "#060606");

  return (
    <svg
      viewBox="0 0 160 180"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="18" y1="14" x2="144" y2="168" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="0.22" stopColor="#e9bd65" />
          <stop offset="0.5" stopColor="#a87328" />
          <stop offset="0.72" stopColor="#f0cf82" />
          <stop offset="1" stopColor="#ba8132" />
        </linearGradient>
        <filter id={`${gradientId}-shadow`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000000" floodOpacity="0.38" />
        </filter>
      </defs>
      <g fill="none" strokeLinecap="square" strokeLinejoin="round" filter={tone === "gold" ? `url(#${gradientId}-shadow)` : undefined}>
        <path d="M123 27H82C49 27 29 48 29 76s20 48 53 48h39" stroke={stroke} strokeWidth="18" />
        <path d="M39 58h39c33 0 53 21 53 48s-20 48-53 48H37" stroke={cutoutColor} strokeWidth="28" />
        <path d="M39 58h39c33 0 53 21 53 48s-20 48-53 48H37" stroke={stroke} strokeWidth="18" />
      </g>
    </svg>
  );
}

function CompactLinkMark({ className, title }: { className?: string; title?: string }) {
  const gradientId = `caprilinks-link-${useId().replaceAll(":", "")}`;
  return (
    <svg viewBox="0 0 46 32" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      <defs>
        <linearGradient id={gradientId} x1="2" y1="3" x2="43" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f2d58d" /><stop offset="0.5" stopColor="#c4933d" /><stop offset="1" stopColor="#efd18d" />
        </linearGradient>
      </defs>
      <ellipse cx="16" cy="16" rx="11.5" ry="10" fill="none" stroke={`url(#${gradientId})`} strokeWidth="3" />
      <path d="M22 7.7A12.7 12.7 0 0 1 28.5 6C35.4 6 41 10.5 41 16s-5.6 10-12.5 10S16 21.5 16 16c0-2.1.8-4 2.3-5.7" fill="#060606" stroke="#060606" strokeWidth="6" strokeLinecap="round" />
      <ellipse cx="29" cy="16" rx="11.5" ry="10" fill="none" stroke={`url(#${gradientId})`} strokeWidth="3" />
    </svg>
  );
}

function Wordmark({
  tone,
  showTagline,
  size,
  className
}: {
  tone: CapriLinksLogoTone;
  showTagline: boolean;
  size: CapriLinksLogoSize;
  className?: string;
}) {
  const primaryColor = tone === "gold" ? "#f5f5f1" : TONE[tone];
  const accentColor = tone === "gold" ? TONE.gold : TONE[tone];

  return (
    <span className={cn("inline-flex min-w-0 flex-col", className)}>
      <span
        className={cn("whitespace-nowrap font-sans font-light uppercase leading-none tracking-[0.34em]", SIZE[size].wordmark)}
        style={{ color: primaryColor }}
      >
        CAPRI<span style={{ color: accentColor }}>LINKS</span>
      </span>
      {showTagline ? (
        <span
          className={cn("mt-2 whitespace-nowrap font-sans font-medium uppercase leading-none tracking-[0.42em]", SIZE[size].tagline)}
          style={{ color: accentColor }}
        >
          Connections that elevate
        </span>
      ) : null}
    </span>
  );
}

export function CapriLinksLogo({
  variant = "horizontal",
  tone = "gold",
  showTagline,
  size = "md",
  className,
  markClassName,
  wordmarkClassName
}: {
  variant?: CapriLinksLogoVariant;
  tone?: CapriLinksLogoTone;
  showTagline?: boolean;
  size?: CapriLinksLogoSize;
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
}) {
  const taglineVisible = showTagline ?? variant === "primary";
  const label = taglineVisible ? "CapriLinks — Connections that elevate" : "CapriLinks";
  const markSize = SIZE[size].mark;

  if (variant === "minimal") {
    return <CapriLinksSymbol tone={tone} className={cn(markSize, className, markClassName)} title={label} />;
  }

  if (variant === "app-icon" || variant === "outline-icon" || variant === "filled-icon" || variant === "circle-icon") {
    const filled = variant === "filled-icon" || variant === "circle-icon";
    const rounded = variant === "circle-icon" ? "rounded-full" : "rounded-[24%]";
    return (
      <span
        role="img"
        aria-label={label}
        className={cn(
          "inline-flex aspect-square items-center justify-center",
          rounded,
          filled ? "bg-[#d8b15d]" : "border border-[#d8b15d]/55 bg-[#0d0d0d]",
          variant === "app-icon" && "shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04),0_12px_32px_rgba(0,0,0,0.32)]",
          markSize,
          className
        )}
      >
        <CapriLinksSymbol
          tone={filled ? "black" : tone}
          cutout={filled ? "#d8b15d" : undefined}
          className={cn("h-[72%] w-[72%]", markClassName)}
        />
      </span>
    );
  }

  if (variant === "primary") {
    return (
      <span role="img" aria-label={label} className={cn("inline-flex flex-col items-center text-center", className)}>
        <CapriLinksSymbol tone={tone} className={cn(markSize, markClassName)} />
        <Wordmark tone={tone} showTagline={false} size={size} className={cn("mt-5", wordmarkClassName)} />
        <span className="mt-4 h-px w-full max-w-sm bg-gradient-to-r from-transparent via-[#d8b15d] to-transparent" aria-hidden />
        {taglineVisible ? (
          <span
            className={cn("mt-4 font-sans font-medium uppercase leading-none tracking-[0.42em]", SIZE[size].tagline)}
            style={{ color: tone === "gold" ? TONE.gold : TONE[tone] }}
          >
            Connections that elevate
          </span>
        ) : null}
      </span>
    );
  }

  const horizontalTone = variant === "monochrome" && tone === "gold" ? "white" : tone;
  if (variant === "horizontal") {
    return (
      <span role="img" aria-label={label} className={cn("inline-flex min-w-0 items-center gap-2.5", className)}>
        <CompactLinkMark className={cn("h-7 w-10 shrink-0", markClassName)} />
        <span className={cn("inline-flex min-w-0 flex-col", wordmarkClassName)}>
          <span className="whitespace-nowrap text-[1.02rem] font-bold leading-none tracking-[-0.045em] text-[#f5f5f1]">CapriLinks</span>
          {taglineVisible ? <span className="mt-1.5 whitespace-nowrap text-[0.4rem] font-semibold uppercase leading-none tracking-[0.32em] text-[#d8b15d]">Connections that elevate</span> : null}
        </span>
      </span>
    );
  }
  return (
    <span role="img" aria-label={label} className={cn("inline-flex min-w-0 items-center", className)}>
      <CapriLinksSymbol tone={horizontalTone} className={cn(markSize, "shrink-0", markClassName)} />
      <span className="mx-3 h-8 w-px shrink-0 bg-[#d8b15d]/60 sm:mx-4" aria-hidden />
      <Wordmark tone={horizontalTone} showTagline={taglineVisible} size={size} className={wordmarkClassName} />
    </span>
  );
}

export { CapriLinksSymbol };
