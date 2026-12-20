import Link from "next/link";
import { getAlerts } from "@/lib/alerts";
import { getCurrentUserId } from "@/lib/user";

function Bell({ count }: { count: number }) {
  return (
    <Link
      href="/alerts"
      aria-label={count > 0 ? `Alerts, ${count} new` : "Alerts"}
      className="relative grid size-11 place-items-center rounded-full text-muted hover:bg-line/60 hover:text-ink sm:size-9"
    >
      <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        <path d="M5 8.5a5 5 0 0 1 10 0c0 3.5 1.5 5 1.5 5h-13S5 12 5 8.5Z" strokeLinejoin="round" />
        <path d="M8.5 16a1.6 1.6 0 0 0 3 0" strokeLinecap="round" />
      </svg>
      {count > 0 && (
        <span className="absolute right-1.5 top-1.5 grid sm:right-0.5 sm:top-0.5 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-4 text-accent-ink">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

/** Header bell with the number of new episodes and releases. */
export async function AlertBell() {
  const userId = await getCurrentUserId();
  const alerts = await getAlerts(userId);
  return <Bell count={alerts.length} />;
}

export function AlertBellFallback() {
  return <Bell count={0} />;
}
