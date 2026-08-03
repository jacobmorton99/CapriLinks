import Image from "next/image";

export function CapriLinksPrimaryLogo({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex w-full justify-center overflow-hidden bg-black ${className}`}
      data-brand-asset="caprilinks-primary-lockup"
    >
      <Image
        src="/brand/caprilinks-primary-lockup.png"
        alt="CapriLinks — Connections That Elevate"
        width={926}
        height={579}
        priority
        unoptimized
        draggable={false}
        sizes="(max-width: 640px) 224px, 320px"
        className="block h-auto w-full object-contain"
      />
    </div>
  );
}
