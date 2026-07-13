import Image from "next/image";

type CapriLinksHorizontalLogoProps = {
  className?: string;
  presentation?: "full" | "navigation";
};

export function CapriLinksHorizontalLogo({
  className = "",
  presentation = "full",
}: CapriLinksHorizontalLogoProps) {
  const navigation = presentation === "navigation";

  return (
    <div
      className={`${
        navigation
          ? "relative aspect-[57/13] w-full overflow-hidden bg-black"
          : "flex w-full justify-center bg-black"
      } ${className}`}
      data-brand-asset="caprilinks-horizontal-lockup-v1"
      data-brand-crop={navigation ? "navigation" : undefined}
    >
      <Image
        src="/brand/caprilinks-horizontal-lockup-v1.png"
        alt="CapriLinks — Connections That Elevate"
        width={626}
        height={220}
        priority
        unoptimized
        draggable={false}
        sizes={navigation ? "(max-width: 640px) 220px, 250px" : "(max-width: 660px) 100vw, 626px"}
        className={
          navigation
            ? "absolute left-[-3.51%] top-[-30.77%] block h-auto w-[109.83%] max-w-none object-contain"
            : "block h-auto w-full max-w-[626px] object-contain"
        }
      />
    </div>
  );
}
