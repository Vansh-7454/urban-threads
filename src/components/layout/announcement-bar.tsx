interface AnnouncementBarProps {
  text?: string;
}

const DEFAULT_ANNOUNCEMENT =
  "Complimentary Pan-India Delivery above ₹1,999 · Cash on Delivery Available · 7-Day Easy Returns";

export function AnnouncementBar({ text }: AnnouncementBarProps) {
  const displayText = text?.trim() || DEFAULT_ANNOUNCEMENT;

  return (
    <div className="bg-[#1677BB] text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-1.5 text-center text-xs font-medium tracking-wide sm:px-6">
        <span className="hidden h-2 w-2 rounded-full bg-[#FFD52E] sm:inline-block" aria-hidden />
        <span>{displayText}</span>
      </div>
    </div>
  );
}
