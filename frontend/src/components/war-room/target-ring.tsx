interface TargetRingProps {
  monthlyBookings: number;
  monthlyTarget: number;
  targetProgress: number;
}

export function TargetRing({ monthlyBookings, monthlyTarget, targetProgress }: TargetRingProps) {
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(targetProgress, 100) / 100) * circumference;
  const progressColor =
    targetProgress >= 100
      ? 'text-green-500'
      : targetProgress >= 75
        ? 'text-yellow-500'
        : targetProgress >= 50
          ? 'text-orange-500'
          : 'text-red-500';

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-neutral-800 bg-neutral-900 px-6 py-8">
      <svg width="160" height="160" viewBox="0 0 160 160">
        {/* Background circle */}
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          className="text-neutral-800"
        />
        {/* Progress arc */}
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          className={`transition-all duration-1000 ${progressColor}`}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          transform="rotate(-90 80 80)"
        />
        {/* Percentage text */}
        <text
          x="80"
          y="72"
          textAnchor="middle"
          className="fill-white text-3xl font-bold"
          style={{ fontSize: '28px' }}
        >
          {Math.round(targetProgress)}%
        </text>
        <text
          x="80"
          y="96"
          textAnchor="middle"
          className="fill-neutral-400 text-xs"
          style={{ fontSize: '12px' }}
        >
          {monthlyBookings}/{monthlyTarget}
        </text>
      </svg>
      <span className="text-sm font-medium text-neutral-400">Monthly Target</span>
    </div>
  );
}
