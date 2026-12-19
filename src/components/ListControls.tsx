"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createList, deleteList, renameList, setListItem } from "@/app/actions";
import { useAction } from "@/components/useAction";

export function NewListForm() {
  const { pending, error, run } = useAction();
  const [name, setName] = useState("");
  return (
    <form
      className="flex max-w-md flex-wrap gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const text = name.trim();
        if (!text) return;
        run(async () => {
          await createList(text);
          setName("");
        });
      }}
    >
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Name a new list"
        aria-label="New list name"
        maxLength={60}
        className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2 text-sm placeholder:text-muted"
      />
      <button
        type="submit"
        disabled={pending || !name.trim()}
        className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg disabled:opacity-50"
      >
        Create list
      </button>
      {error && (
        <p role="alert" className="w-full text-sm text-accent">
          {error}
        </p>
      )}
    </form>
  );
}

/** Rename and delete buttons on a list's own page. */
export function ListControls({ listId, name }: { listId: number; name: string }) {
  const router = useRouter();
  const { pending, error, run } = useAction();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const button =
    "rounded-full border border-line px-3 py-1 text-sm text-muted hover:text-ink disabled:opacity-60";

  if (editing) {
    return (
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const text = draft.trim();
          if (!text) return;
          run(async () => {
            await renameList(listId, text);
            setEditing(false);
          });
        }}
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          aria-label="List name"
          maxLength={60}
          autoFocus
          className="rounded-md border border-line bg-surface px-2 py-1 text-sm"
        />
        <button type="submit" disabled={pending || !draft.trim()} className={button}>
          Save
        </button>
        <button type="button" onClick={() => setEditing(false)} className={button}>
          Cancel
        </button>
        {error && (
          <span role="alert" className="text-sm text-accent">
            {error}
          </span>
        )}
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => {
          setDraft(name);
          setEditing(true);
        }}
        className={button}
      >
        Rename
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (
            window.confirm(
              `Delete the list "${name}"? The shows and movies stay in your library.`,
            )
          ) {
            run(async () => {
              await deleteList(listId);
              router.push("/lists");
            });
          }
        }}
        className={button}
      >
        Delete list
      </button>
      {error && (
        <span role="alert" className="text-sm text-accent">
          {error}
        </span>
      )}
    </div>
  );
}

export function RemoveFromList({
  listId,
  kind,
  id,
}: {
  listId: number;
  kind: "show" | "movie";
  id: number;
}) {
  const { pending, error, run } = useAction();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => run(() => setListItem(listId, kind, id, false))}
      className="text-xs text-muted underline-offset-2 hover:text-accent hover:underline disabled:opacity-60"
    >
      {error ? "Not removed. Retry" : "Remove"}
    </button>
  );
}
