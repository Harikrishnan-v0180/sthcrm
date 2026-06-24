import { CheckCircle2 } from "lucide-react";

interface TimelineItem {
  label: string;
  done: boolean;
}

export function ProgressTimeline({ items }: { items: TimelineItem[] }) {
  const firstPendingIndex = items.findIndex((item) => !item.done);

  return (
    <ol className="relative space-y-0">
      {items.map((item, i) => {
        const isInProgress = i === firstPendingIndex;
        const isPast = item.done;
        const isFuture = !item.done && !isInProgress;

        return (
          <li key={i} className="flex gap-4 group">
            {/* Left: icon + vertical line */}
            <div className="flex flex-col items-center">
              <div className="relative z-10 flex items-center justify-center w-8 h-8 rounded-full shrink-0">
                {isPast ? (
                  <CheckCircle2 className="w-6 h-6 text-green-500" />
                ) : isInProgress ? (
                  <div className="w-6 h-6 rounded-full border-2 border-blue-500 flex items-center justify-center bg-white">
                    <div className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse" />
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-full border-2 border-slate-200 bg-white" />
                )}
              </div>
              {/* Connector line */}
              {i < items.length - 1 && (
                <div
                  className="w-px flex-1 mt-0.5"
                  style={{
                    background: isPast
                      ? "#22c55e"
                      : isInProgress
                        ? "linear-gradient(to bottom, #3b82f6, #e2e8f0)"
                        : "#e2e8f0",
                    minHeight: "24px",
                  }}
                />
              )}
            </div>

            {/* Right: text */}
            <div className="pb-6 flex items-center gap-3 min-h-[2rem]">
              <span
                className={`text-sm leading-snug ${
                  isPast
                    ? "text-slate-700 font-medium"
                    : isInProgress
                      ? "text-slate-900 font-semibold"
                      : "text-slate-400"
                }`}
              >
                {item.label}
              </span>
              {isInProgress && (
                <span className="text-xs text-blue-600 font-semibold bg-blue-50 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                  In Progress
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
