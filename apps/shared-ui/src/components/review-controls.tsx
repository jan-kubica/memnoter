import { Kbd } from "@/components/ui/kbd";
import { formatInterval, GRADES, type Grade } from "@/lib/fsrs";
import { GRADE_STYLES } from "@/lib/review-palette";
import { cn } from "@/lib/utils";

const REVIEW_BUTTON =
  "group relative flex h-12 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring";

export function ReviewControls({ revealed, preview, now, onReveal, onRate, gradingDisabled = false }: {
  revealed: boolean;
  gradingDisabled?: boolean;
  preview?: Record<Grade, number> | null;
  now: number;
  onReveal: () => void;
  onRate: (rating: Grade) => void;
}) {
  return (
    <div className="@container mt-auto w-full shrink-0 pt-6 pb-2">
      <div className="grid grid-cols-1 gap-2 @min-[14rem]:grid-cols-2 @min-[40rem]:grid-cols-4">
        {!revealed ? (
          <button
            type="button"
            className={cn(REVIEW_BUTTON, "col-span-full bg-primary text-primary-foreground hover:bg-primary/80")}
            onClick={onReveal}
          >
            Show answer
            <Kbd className="hidden @min-[12rem]:inline-flex">Space</Kbd>
          </button>
        ) : (
          GRADES.map(({ rating, label, key }) => (
            <button
              key={rating}
              type="button"
              disabled={gradingDisabled}
              className={cn(REVIEW_BUTTON, GRADE_STYLES[rating], "disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground")}
              onClick={() => onRate(rating)}
            >
              <span className="flex flex-col items-center leading-tight @min-[22rem]:flex-row @min-[22rem]:gap-1.5">
                {label}
                {preview && (
                  <span className="font-normal tabular-nums">
                    ({formatInterval(preview[rating] - now)})
                  </span>
                )}
              </span>
              <Kbd>{key}</Kbd>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
