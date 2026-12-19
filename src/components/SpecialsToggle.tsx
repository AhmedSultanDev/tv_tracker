"use client";

import { setIncludeSpecials } from "@/app/actions";
import { useAction } from "@/components/useAction";

export function SpecialsToggle({
  showId,
  include,
}: {
  showId: number;
  include: boolean;
}) {
  const { pending, error, run } = useAction();
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-muted">
      <input
        type="checkbox"
        checked={include}
        disabled={pending}
        onChange={() => run(() => setIncludeSpecials(showId, !include))}
        className="size-4 accent-[var(--accent)]"
      />
      Include specials
      {error && (
        <span role="alert" className="text-accent">
          Not saved
        </span>
      )}
    </label>
  );
}
