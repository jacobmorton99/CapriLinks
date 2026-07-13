import Image from "next/image";

type CapriLinksHorizontalLogoProps = {
  className?: string;
};

export function CapriLinksHorizontalLogo({
  className = "",
}: CapriLinksHorizontalLogoProps) {
  return (
    <div
      className={`flex w-full justify-center bg-black ${className}`}
      data-brand-asset="caprilinks-horizontal-lockup-v1"
    >
      <Image
        src="/brand/caprilinks-horizontal-lockup-v1.png"
        alt="CapriLinks — Connections That Elevate"
        width={626}
        height={220}
        priority
        unoptimized
        draggable={false}
        sizes="(max-width: 660px) 100vw, 626px"
        className="block h-auto w-full max-w-[626px] object-contain"
      />
    </div>
  );
}
