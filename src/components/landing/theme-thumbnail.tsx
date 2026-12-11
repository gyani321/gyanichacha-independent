import type { LearningThemeId } from "@/types";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/** Compact interface thumbnail that differs structurally per theme. */
export function ThemeThumbnail({ themeId }: { themeId: LearningThemeId }) {
  if (themeId === "little-explorers") {
    return (
      <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <div key={index} className="rounded-xl bg-brand-soft p-2">
            <div className="grid size-7 place-items-center rounded-lg bg-surface text-brand-strong">
              <Icon name={index === 2 ? "star" : "book"} size={14} />
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-brand/25" />
            <div className="mt-1 h-1.5 w-2/3 rounded-full bg-brand/15" />
          </div>
        ))}
      </div>
    );
  }

  if (themeId === "young-explorers") {
    return (
      <div
        className="relative flex items-center justify-between rounded-xl bg-brand-soft p-3"
        aria-hidden="true"
      >
        <span className="absolute inset-x-6 top-1/2 border-t-2 border-dashed border-brand/35" />
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={cn(
              "relative grid size-7 place-items-center rounded-full border-2 text-[0.6rem] font-extrabold",
              index < 2
                ? "border-brand bg-brand text-on-brand"
                : "border-brand/40 bg-surface text-brand-strong",
            )}
          >
            {index + 1}
          </span>
        ))}
      </div>
    );
  }

  if (themeId === "knowledge-champions") {
    return (
      <div className="rounded-xl bg-brand-soft p-3" aria-hidden="true">
        <div className="flex items-end gap-1.5">
          {[45, 65, 55, 82, 70].map((height, index) => (
            <div
              key={index}
              className="w-full rounded-t-md bg-brand/70"
              style={{ height: `${height * 0.45}px` }}
            />
          ))}
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <span className="rounded-md bg-accent px-1.5 py-0.5 text-[0.6rem] font-extrabold text-on-accent">
            XP
          </span>
          <span className="h-1.5 flex-1 rounded-full bg-brand/20" />
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-brand-soft p-3" aria-hidden="true">
      <div className="space-y-1.5">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-brand/60" />
            <span className="h-1.5 flex-1 rounded-full bg-brand/20" />
            <span className="h-1.5 w-6 rounded-full bg-brand/45" />
          </div>
        ))}
      </div>
      <div className="mt-2 border-t border-brand/20 pt-1.5">
        <span className="block h-1.5 w-1/2 rounded-full bg-brand/30" />
      </div>
    </div>
  );
}
