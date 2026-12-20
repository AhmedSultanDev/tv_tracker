"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

// Wait for a short pause in typing before updating the page.
const DELAY_MS = 200;

const inputClass =
  "w-full rounded-full border border-line bg-surface px-5 py-2.5 pr-12 placeholder:text-muted";

/** Field that narrows the Shows or Movies page to titles matching the text. */
export function LibrarySearch({
  path,
  placeholder,
}: {
  /** Page being searched, e.g. "/shows". */
  path: string;
  placeholder: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  const [value, setValue] = useState(urlQuery);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function go(text: string) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const query = text.trim();
    if (query === urlQuery) return;
    startTransition(() => {
      // Keep any filters that are set.
      const next = new URLSearchParams(searchParams);
      if (query) next.set("q", query);
      else next.delete("q");
      const search = next.toString();
      router.replace(search ? `${path}?${search}` : path, { scroll: false });
    });
  }

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  // Follow the address bar when it changes from outside, but never overwrite
  // what is being typed.
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setValue(urlQuery);
  }, [urlQuery]);

  return (
    // The plain form still works if JavaScript has not loaded yet.
    <form
      action={path}
      role="search"
      className="relative mb-4"
      onSubmit={(event) => {
        event.preventDefault();
        go(value);
        // Put the phone keyboard away so the results are visible.
        inputRef.current?.blur();
      }}
    >
      <input
        ref={inputRef}
        name="q"
        type="search"
        enterKeyHint="search"
        aria-label={placeholder}
        value={value}
        onChange={(event) => {
          const text = event.target.value;
          setValue(text);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => go(text), DELAY_MS);
        }}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={100}
        className={inputClass}
      />
      {pending && (
        <span
          role="status"
          aria-label="Searching"
          className="absolute right-4 top-1/2 size-4 -translate-y-1/2 animate-spin rounded-full border-2 border-line border-t-accent"
        />
      )}
    </form>
  );
}

/** Shown in the prerendered page until the address bar can be read. */
export function LibrarySearchFallback({ placeholder }: { placeholder: string }) {
  return (
    <div className="mb-4">
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        disabled
        className={inputClass}
      />
    </div>
  );
}
