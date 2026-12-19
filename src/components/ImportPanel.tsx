"use client";

import { useRef, useState } from "react";
import { importList, importMovie, importShow } from "@/app/import-actions";
import type { ImportPlan, ImportResult } from "@/lib/backup";
import { buildPlan } from "@/lib/import-parse";

type Phase =
  | { step: "idle" }
  | { step: "ready"; plan: ImportPlan }
  | { step: "running"; done: number; total: number; current: string }
  | { step: "finished"; results: ImportResult[]; cancelled: boolean };

const primary =
  "rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink hover:opacity-90 disabled:opacity-60";
const secondary =
  "rounded-full border border-line px-4 py-2 text-sm font-medium hover:bg-line/50";

/** Import an Ahmed Show Tracker backup or a TV Time data export, one title at a time. */
export function ImportPanel() {
  const [phase, setPhase] = useState<Phase>({ step: "idle" });
  const [error, setError] = useState<string | null>(null);
  const cancelled = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  async function choose(files: FileList | null) {
    setError(null);
    if (!files || files.length === 0) return;
    try {
      const loaded = await Promise.all(
        [...files]
          .filter((f) => /\.(csv|json)$/i.test(f.name))
          .map(async (f) => ({ name: f.name, text: await f.text() })),
      );
      if (loaded.length === 0) {
        setError("Choose .csv files from a TV Time export, or an Ahmed Show Tracker .json backup.");
        return;
      }
      const plan = buildPlan(loaded);
      if (plan.shows.length + plan.movies.length + plan.lists.length === 0) {
        setError(
          "No shows or movies were found in those files. The columns may be ones this importer doesn't know.",
        );
        return;
      }
      setPhase({ step: "ready", plan });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Those files could not be read.");
    }
  }

  async function start(plan: ImportPlan) {
    cancelled.current = false;
    const jobs: { title: string; run: () => Promise<ImportResult> }[] = [
      ...plan.shows.map((s) => ({ title: s.name, run: () => importShow(s) })),
      ...plan.movies.map((m) => ({ title: m.name, run: () => importMovie(m) })),
      // Lists last, so the titles they point to are already stored.
      ...plan.lists.map((l) => ({ title: l.name, run: () => importList(l) })),
    ];
    const results: ImportResult[] = [];
    for (let i = 0; i < jobs.length; i++) {
      if (cancelled.current) break;
      setPhase({ step: "running", done: i, total: jobs.length, current: jobs[i].title });
      try {
        results.push(await jobs[i].run());
      } catch {
        results.push({
          ok: false,
          title: jobs[i].title,
          reason: "The server could not be reached",
        });
      }
    }
    setPhase({ step: "finished", results, cancelled: cancelled.current });
  }

  function reset() {
    setPhase({ step: "idle" });
    setError(null);
    if (input.current) input.current.value = "";
  }

  if (phase.step === "ready") {
    const { plan } = phase;
    const episodes = plan.shows.reduce((n, s) => n + s.episodes.length, 0);
    return (
      <div className="space-y-3">
        <p className="text-sm">
          Found <strong>{plan.shows.length}</strong> shows with{" "}
          <strong>{episodes.toLocaleString("en")}</strong> watched episodes,{" "}
          <strong>{plan.movies.length}</strong> movies
          {plan.lists.length > 0 && (
            <>
              {" "}
              and <strong>{plan.lists.length}</strong> lists
            </>
          )}
          .
          {plan.skipped > 0 &&
            ` ${plan.skipped.toLocaleString("en")} rows had nothing usable and will be skipped.`}
        </p>
        <p className="text-sm text-muted">
          Each title is looked up on TMDB, so a large library takes a few
          minutes. Nothing already in your library is removed or overwritten.
        </p>
        <div className="flex gap-2">
          <button type="button" className={primary} onClick={() => start(plan)}>
            Start import
          </button>
          <button type="button" className={secondary} onClick={reset}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  if (phase.step === "running") {
    const percent = Math.round((phase.done / phase.total) * 100);
    return (
      <div className="space-y-3" role="status">
        <p className="text-sm">
          Importing {phase.done + 1} of {phase.total}:{" "}
          <span className="font-medium">{phase.current}</span>
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
        </div>
        <button
          type="button"
          className={secondary}
          onClick={() => {
            cancelled.current = true;
          }}
        >
          Stop after this one
        </button>
      </div>
    );
  }

  if (phase.step === "finished") {
    const ok = phase.results.filter((r) => r.ok);
    const failed = phase.results.filter((r) => !r.ok);
    const added = ok.reduce((n, r) => n + (r.ok ? r.added : 0), 0);
    const missing = ok.filter((r) => r.ok && r.missing > 0);
    const guessed = ok.filter((r) => r.ok && r.guessedFrom);
    const reordered = ok.filter((r) => r.ok && r.byOrder);
    return (
      <div className="space-y-3 text-sm">
        <p>
          {phase.cancelled ? "Stopped. " : "Done. "}
          Imported <strong>{ok.length}</strong> titles and{" "}
          <strong>{added.toLocaleString("en")}</strong> new watch records.
        </p>
        {failed.length > 0 && (
          <details>
            <summary className="text-accent">
              {failed.length} could not be imported
            </summary>
            <ul className="mt-2 max-h-48 list-disc overflow-y-auto pl-5 text-muted">
              {failed.map((r, i) => (
                <li key={i}>
                  {r.title}: {r.ok ? "" : r.reason}
                </li>
              ))}
            </ul>
          </details>
        )}
        {guessed.length > 0 && (
          <details open>
            <summary className="text-accent">
              {guessed.length} matched by name only. Check these are the right
              ones
            </summary>
            <ul className="mt-2 max-h-48 list-disc overflow-y-auto pl-5 text-muted">
              {guessed.map((r, i) => (
                <li key={i}>
                  “{r.ok ? r.guessedFrom : ""}” was imported as “{r.title}”
                </li>
              ))}
            </ul>
          </details>
        )}
        {reordered.length > 0 && (
          <details>
            <summary className="text-muted">
              {reordered.length} shows are split into seasons differently on
              TMDB, so their episodes were matched by running order
            </summary>
            <ul className="mt-2 max-h-48 list-disc overflow-y-auto pl-5 text-muted">
              {reordered.map((r, i) => (
                <li key={i}>{r.title}</li>
              ))}
            </ul>
          </details>
        )}
        {missing.length > 0 && (
          <details>
            <summary className="text-muted">
              {missing.length} shows had episodes TMDB doesn&apos;t list
            </summary>
            <ul className="mt-2 max-h-48 list-disc overflow-y-auto pl-5 text-muted">
              {missing.map((r, i) => (
                <li key={i}>
                  {r.title}: {r.ok ? r.missing : 0} episodes skipped
                </li>
              ))}
            </ul>
          </details>
        )}
        <button type="button" className={secondary} onClick={reset}>
          Import more
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <input
        ref={input}
        type="file"
        accept=".csv,.json"
        multiple
        aria-label="Files to import"
        onChange={(event) => choose(event.target.files)}
        className="block w-full max-w-md text-sm file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-bg"
      />
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
