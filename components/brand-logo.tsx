import { CapriLinksHorizontalLogo } from "@/components/brand/CapriLinksHorizontalLogo";
import { CapriLinksPrimaryLogo } from "@/components/brand/CapriLinksPrimaryLogo";
import { CapriLinksSymbolLogo } from "@/components/brand/CapriLinksSymbolLogo";
import { cn } from "@/lib/utils";

const HORIZONTAL_WIDTH = {
  sm: "w-32",
  md: "w-40",
  lg: "w-48",
  xl: "w-64"
} as const;

const PRIMARY_WIDTH = {
  sm: "w-40",
  md: "w-48",
  lg: "w-64",
  xl: "w-80"
} as const;

const SYMBOL_WIDTH = {
  sm: "w-10",
  md: "w-14",
  lg: "w-20",
  xl: "w-24"
} as const;

export type BrandLogoVariant = "horizontal" | "primary" | "symbol";

export function BrandLogo({
  className,
  size = "md",
  variant
}: {
  className?: string;
  size?: keyof typeof HORIZONTAL_WIDTH;
  variant: BrandLogoVariant;
}) {
  const width =
    variant === "primary"
      ? PRIMARY_WIDTH[size]
      : variant === "symbol"
        ? SYMBOL_WIDTH[size]
        : HORIZONTAL_WIDTH[size];

  return (
    <div className={cn("overflow-hidden", width, variant !== "symbol" && "rounded-lg", className)}>
      {variant === "primary" ? (
        <CapriLinksPrimaryLogo />
      ) : variant === "symbol" ? (
        <CapriLinksSymbolLogo />
      ) : (
        <CapriLinksHorizontalLogo presentation="navigation" />
      )}
    </div>
  );
}
