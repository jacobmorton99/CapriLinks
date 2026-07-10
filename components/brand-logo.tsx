import Image from "next/image";

import { cn } from "@/lib/utils";

const MARK_SIZE = {
  sm: "h-10 w-8",
  md: "h-14 w-11",
  lg: "h-20 w-16"
};

const TEXT_SIZE = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-3xl"
};

export function BrandMark({
  className,
  size = "md"
}: {
  className?: string;
  size?: keyof typeof MARK_SIZE;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        MARK_SIZE[size],
        className
      )}
      aria-hidden
    >
      <Image
        src="/images/caprilinks-logo-mark.png"
        alt=""
        width={1072}
        height={1392}
        className="h-full w-full object-contain drop-shadow-[0_10px_26px_rgba(0,0,0,0.38)]"
        draggable={false}
      />
    </span>
  );
}

export function BrandLogo({
  className,
  markClassName,
  textClassName,
  size = "md"
}: {
  className?: string;
  markClassName?: string;
  textClassName?: string;
  size?: keyof typeof MARK_SIZE;
}) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <BrandMark size={size} className={markClassName} />
      <span
        className={cn(
          "font-serif font-semibold leading-none tracking-[-0.01em] text-[#f4efe7]",
          TEXT_SIZE[size],
          textClassName
        )}
      >
        CapriLinks
      </span>
    </span>
  );
}
