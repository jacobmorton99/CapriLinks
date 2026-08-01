import Image from "next/image";

type CapriLinksSymbolLogoProps = {
  className?: string;
};

export function CapriLinksSymbolLogo({ className = "" }: CapriLinksSymbolLogoProps) {
  return (
    <Image
      src="/brand/caprilinks-symbol-gold.svg"
      alt="CapriLinks"
      width={160}
      height={180}
      priority
      draggable={false}
      className={`block h-auto w-full object-contain ${className}`}
      data-brand-asset="caprilinks-symbol-gold"
    />
  );
}
