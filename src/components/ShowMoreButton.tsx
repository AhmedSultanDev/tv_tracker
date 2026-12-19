"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Loads the next page of results in place, keeping the scroll position. */
export function ShowMoreButton({ href }: { href: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(() => router.replace(href, { scroll: false }))
      }
      className="rounded-full border border-line px-6 py-2 text-sm font-semibold hover:bg-line/50 disabled:opacity-60"
    >
      {pending ? "Loading…" : "Show more"}
    </button>
  );
}
