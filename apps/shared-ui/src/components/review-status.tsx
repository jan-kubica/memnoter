import { CheckCircle2, Clock } from "lucide-react";
import type { ReactNode } from "react";
import { formatInterval } from "@/lib/fsrs";

export function ReviewStatus({ nextDueAt, now, reviewed, incomplete, children }: {
  nextDueAt: number | null;
  now: number;
  reviewed: number;
  incomplete: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-3 text-center">
      {nextDueAt !== null ? (
        <>
          <Clock className="size-10 text-muted-foreground" />
          <h1 className="text-2xl font-semibold">Next card in {formatInterval(nextDueAt - now)}</h1>
          <p className="text-muted-foreground">It shows here once it is due.</p>
          {children}
        </>
      ) : (
        <>
          {!incomplete && <CheckCircle2 className="size-10 text-emerald-800 dark:text-emerald-400" />}
          <h1 className="text-2xl font-semibold">{incomplete ? "No due cards in checked notes" : "All caught up"}</h1>
          <p className="text-muted-foreground">
            {reviewed > 0
              ? `You reviewed ${reviewed} ${reviewed === 1 ? "card" : "cards"}.`
              : "No cards are due right now."}
          </p>
        </>
      )}
    </div>
  );
}
