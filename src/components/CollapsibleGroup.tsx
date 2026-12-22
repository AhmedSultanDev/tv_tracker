"use client";

import { useId, useSyncExternalStore, type ReactNode } from "react";

const EVENT = "group-toggle";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readClosed(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/**
 * A library section whose heading folds its contents away. Which groups are
 * folded is remembered in this browser.
 */
export function CollapsibleGroup({
  id,
  title,
  count,
  children,
}: {
  /** Name the folded state is saved under, e.g. "shows-watching". */
  id: string;
  title: string;
  count: number;
  children: ReactNode;
}) {
  const key = `group-closed:${id}`;
  const contentId = useId();
  // Open on the server and until the saved choice has been read.
  const closed = useSyncExternalStore(
    subscribe,
    () => readClosed(key),
    () => false,
  );

  function toggle() {
    try {
      if (closed) localStorage.removeItem(key);
      else localStorage.setItem(key, "1");
    } catch {
      // Storage is unavailable (private browsing); the group just stays open.
    }
    window.dispatchEvent(new Event(EVENT));
  }

  return (
    <section>
      <h2 className={closed ? "" : "mb-4"}>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!closed}
          aria-controls={contentId}
          className="-my-2 flex w-full items-center gap-2 py-2 text-left text-sm font-semibold uppercase tracking-wider text-muted hover:text-ink"
        >
          <svg
            viewBox="0 0 20 20"
            className={`size-4 shrink-0 transition-transform ${closed ? "-rotate-90" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="m5 7.5 5 5 5-5" />
          </svg>
          <span>
            {title} <span className="font-normal">({count})</span>
          </span>
        </button>
      </h2>
      {!closed && <div id={contentId}>{children}</div>}
    </section>
  );
}
