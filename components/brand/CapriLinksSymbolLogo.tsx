import Image from "next/image";

export function CapriLinksSymbolLogo({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/brand/caprilinks-symbol-official.png"
      alt="CapriLinks"
      width={184}
      height={199}
      priority
      unoptimized
      draggable={false}
      data-brand-asset="caprilinks-symbol-official"
      className={`block h-auto w-full object-contain ${className}`}
    />
  );
}
