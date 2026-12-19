"use client";

import { useState } from "react";
import { createList, setListItem } from "@/app/actions";
import { useAction } from "@/components/useAction";

/** Dropdown for putting a show or movie on the user's own lists. */
export function ListMenu({
  kind,
  id,
  lists,
}: {
  kind: "show" | "movie";
  id: number;
  lists: { id: number; name: string; has: boolean }[];
}) {
  const { pending, error, run } = useAction();
  const [name, setName] = useState("");
  const on = lists.filter((l) => l.has).length;

  return (
    <details className="relative">
      <summary className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-1.5 text-sm font-medium text-muted hover:text-ink">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M3 4h10M3 8h10M3 12h6" strokeLinecap="round" />
        </svg>
        {on > 0 ? `On ${on} list${on === 1 ? "" : "s"}` : "Add to list"}
      </summary>
      <div className="absolute left-0 z-30 mt-2 w-64 rounded-xl border border-line bg-surface p-3 shadow-lg">
        {lists.length === 0 ? (
          <p className="mb-2 text-sm text-muted">You have no lists yet.</p>
        ) : (
          <ul className="mb-3 max-h-56 space-y-1 overflow-y-auto">
            {lists.map((list) => (
              <li key={list.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-sm hover:bg-line/40">
                  <input
                    type="checkbox"
                    checked={list.has}
                    disabled={pending}
                    onChange={() => run(() => setListItem(list.id, kind, id, !list.has))}
                    className="size-4 accent-[var(--accent)]"
                  />
                  <span className="truncate">{list.name}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const text = name.trim();
            if (!text) return;
            run(async () => {
              const listId = await createList(text);
              await setListItem(listId, kind, id, true);
              setName("");
            });
          }}
        >
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="New list"
            aria-label="New list name"
            maxLength={60}
            className="min-w-0 flex-1 rounded-md border border-line bg-bg px-2 py-1 text-sm"
          />
          <button
            type="submit"
            disabled={pending || !name.trim()}
            className="rounded-md bg-ink px-2.5 py-1 text-sm font-medium text-bg disabled:opacity-50"
          >
            Add
          </button>
        </form>
        {error && (
          <p role="alert" className="mt-2 text-xs text-accent">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
