"use client";

import { markAlertsSeen } from "@/app/actions";
import { useAction } from "@/components/useAction";

export function ClearAlertsButton() {
  const { pending, error, run } = useAction();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => run(markAlertsSeen)}
      className="rounded-full border border-line px-4 py-1.5 text-sm font-medium hover:bg-line/50 disabled:opacity-60"
    >
      {error ? "Not cleared. Retry" : "Clear all"}
    </button>
  );
}
