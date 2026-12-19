"use client";

import { useState, useTransition } from "react";

/** Run a server action with a pending flag and a plain error message. */
export function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<unknown>) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
      } catch {
        setError("That change was not saved. Try again.");
      }
    });
  }

  return { pending, error, run };
}
