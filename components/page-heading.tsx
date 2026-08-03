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
        <h1 className="font-serif text-[2rem] font-semibold leading-tight tracking-[-0.035em] text-[#f5f5f1] sm:text-[2.35rem]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#a29f98]">{description}</p>
      </div>
    </div>
  );
}
