"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

// Wait for a pause in typing before searching, to keep TMDB calls down.
const DELAY_MS = 400;
// One letter matches almost everything; search it only when Enter is pressed.
const MIN_LENGTH = 2;

const inputClass =
  "w-full rounded-full border border-line bg-surface px-5 py-2.5 pr-12 placeholder:text-muted";

/** Search field that updates the results as you type. */
export function SearchBox() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  // Keep the Shows / Movies tab while the text changes.
  const movies = searchParams.get("type") === "movies";
  const [value, setValue] = useState(urlQuery);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function go(text: string, submitted = false) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const query = text.trim();
    if (!submitted && query.length > 0 && query.length < MIN_LENGTH) return;
    if (query === urlQuery) return;
    startTransition(() => {
      // Keep the tab and any filters; start again from the first page.
      const next = new URLSearchParams(searchParams);
      next.delete("more");
      if (query) next.set("q", query);
      else next.delete("q");
      const text = next.toString();
      router.replace(text ? `/search?${text}` : "/search", { scroll: false });
    });
  }

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  // Follow the address bar when it changes from outside (for example the
  // Search link in the header), but never overwrite what is being typed.
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setValue(urlQuery);
  }, [urlQuery]);

  return (
    // The plain form still works if JavaScript has not loaded yet.
    <form
      action="/search"
      role="search"
      className="relative mb-8"
      onSubmit={(event) => {
        event.preventDefault();
        go(value, true);
      }}
    >
      <label htmlFor="q" className="sr-only">
        Show or movie name
      </label>
      <input
        ref={inputRef}
        id="q"
        name="q"
        type="search"
        value={value}
        onChange={(event) => {
          const text = event.target.value;
          setValue(text);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => go(text), DELAY_MS);
        }}
        placeholder="Search shows and movies"
        autoComplete="off"
        autoFocus
        maxLength={100}
        className={inputClass}
      />
      {movies && <input type="hidden" name="type" value="movies" />}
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
export function SearchBoxFallback() {
  return (
    <div className="mb-8">
      <input
        type="search"
        aria-label="Show or movie name"
        placeholder="Search shows and movies"
        disabled
        className={inputClass}
      />
    </div>
  );
}
