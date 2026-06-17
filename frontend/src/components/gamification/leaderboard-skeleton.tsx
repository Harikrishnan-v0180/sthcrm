export function LeaderboardSkeleton() {
  return (
    <div className="space-y-4">
      {/* Top 3 podium skeleton */}
      <div className="grid grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-32 animate-pulse rounded-lg border border-neutral-200 bg-neutral-50"
          />
        ))}
      </div>
      {/* Table rows skeleton */}
      <div className="space-y-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-12 animate-pulse rounded-md bg-neutral-50"
          />
        ))}
      </div>
    </div>
  );
}
