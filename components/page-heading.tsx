export function PageHeading({
  title,
  description
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-1.5 flex shrink-0 flex-col items-center gap-1" aria-hidden>
        <span className="block h-5 w-0.5 rounded-full bg-[#b58d45]" />
        <span className="block h-1.5 w-0.5 rounded-full bg-[#d8b46f]" />
      </div>
      <div>
        <h1 className="font-serif text-[1.9rem] font-semibold leading-tight tracking-normal text-[#100f0d]">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#6b6257]">{description}</p>
      </div>
    </div>
  );
}
