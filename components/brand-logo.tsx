import { CapriLinksLogo, type CapriLinksLogoSize } from "@/components/caprilinks-logo";

export function BrandMark({
  className,
  size = "md"
}: {
  className?: string;
  size?: CapriLinksLogoSize;
}) {
  return (
    <CapriLinksLogo variant="minimal" tone="gold" size={size} className={className} />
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
  size?: CapriLinksLogoSize;
}) {
  return (
    <CapriLinksLogo
      variant="horizontal"
      tone="gold"
      showTagline={false}
      size={size}
      className={className}
      markClassName={markClassName}
      wordmarkClassName={textClassName}
    />
  );
}
