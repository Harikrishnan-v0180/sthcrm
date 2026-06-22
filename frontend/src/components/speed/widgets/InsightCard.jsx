export default function InsightCard({ summary, severity }) {
  const borderColors = {
    info: 'border-l-blue-500',
    warning: 'border-l-orange-500',
    critical: 'border-l-red-500'
  };
  const borderColor = borderColors[severity] || 'border-l-indigo-500';
  return (
    <div className={`card-premium border-l-4 ${borderColor} flex flex-col h-full`}>
      <div className="flex items-center gap-2 mb-3">
        <div className="text-indigo-400 font-bold tracking-widest text-xs uppercase">AI Insight</div>
        <div className="w-full h-[1px] bg-white/5"></div>
      </div>
      <p className="text-[var(--foreground-primary)] text-sm leading-relaxed font-light">
        {summary}
      </p>
    </div>
  );
}
