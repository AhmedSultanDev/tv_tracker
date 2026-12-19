export function ProgressBar({
  watched,
  total,
}: {
  watched: number;
  total: number;
}) {
  const percent = total > 0 ? Math.round((watched / total) * 100) : 0;
  return (
    <div
      className="h-1.5 overflow-hidden rounded-full bg-line"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={watched}
      aria-label={`${watched} of ${total} episodes watched`}
    >
      <div
        className="h-full rounded-full bg-accent transition-[width]"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
