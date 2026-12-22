import { useSiteConfig } from '../lib/SiteContext';

export default function TopBanner() {
  const { announcementVisible, announcementBanner } = useSiteConfig();

  if (!announcementVisible) return null;

  return (
    <div className="bg-[#D9541E] text-[#F5F2EC] py-2 overflow-hidden flex whitespace-nowrap relative z-[60] border-b border-[#111111]/15">
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused] cursor-default">
        <div className="flex shrink-0 items-center">
          {[1, 2, 3, 4, 5].map((_, index) => (
            <span
              key={`first-${index}`}
              className="mx-6 sm:mx-10 text-[11px] font-medium uppercase tracking-[0.2em] flex items-center gap-6 sm:gap-10"
            >
              <span>{announcementBanner}</span>
              <span className="w-1 h-1 rounded-full bg-[#F3EEE3]/70 shrink-0" aria-hidden="true" />
            </span>
          ))}
        </div>
        <div className="flex shrink-0 items-center" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((_, index) => (
            <span
              key={`second-${index}`}
              className="mx-6 sm:mx-10 text-[11px] font-medium uppercase tracking-[0.2em] flex items-center gap-6 sm:gap-10"
            >
              <span>{announcementBanner}</span>
              <span className="w-1 h-1 rounded-full bg-[#F3EEE3]/70 shrink-0" />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
