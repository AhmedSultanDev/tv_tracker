import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { ImportPanel } from "@/components/ImportPanel";
import { RegionSelect, ThemeSelect } from "@/components/SettingsControls";
import { getCurrentUserId, getSettings } from "@/lib/user";

export const metadata: Metadata = { title: "Settings" };

// Countries with streaming data on TMDB that are most likely to be useful.
const REGION_CODES = [
  "AE", "AR", "AT", "AU", "BE", "BR", "CA", "CH", "CL", "CO", "CZ", "DE",
  "DK", "EG", "ES", "FI", "FR", "GB", "GR", "HK", "HU", "ID", "IE", "IL",
  "IN", "IT", "JP", "KR", "MA", "MX", "MY", "NL", "NO", "NZ", "PH", "PL",
  "PT", "RO", "SA", "SE", "SG", "TH", "TR", "TW", "US", "ZA",
];
const regionName = new Intl.DisplayNames(["en"], { type: "region" });
const REGIONS = REGION_CODES.map((code) => ({
  code,
  name: regionName.of(code) ?? code,
})).sort((a, b) => a.name.localeCompare(b.name));

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="font-semibold">{title}</h2>
      <p className="mb-4 mt-1 max-w-2xl text-sm text-muted">{description}</p>
      {children}
    </section>
  );
}

async function Region() {
  const userId = await getCurrentUserId();
  const { region } = await getSettings(userId);
  // Keep a stored country selectable even if it is not in the short list.
  const options = REGIONS.some((r) => r.code === region)
    ? REGIONS
    : [...REGIONS, { code: region, name: regionName.of(region) ?? region }];
  return <RegionSelect region={region} options={options} />;
}

export default function SettingsPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Settings</h1>
      <div className="space-y-4">
        <Section
          title="Appearance"
          description="Choose light or dark, or follow your device's setting. Saved in this browser."
        >
          <ThemeSelect />
        </Section>

        <Section
          title="Country"
          description="Used for the “Where to watch” section on show and movie pages."
        >
          <Suspense
            fallback={<div className="h-9 w-48 animate-pulse rounded-md bg-line/60" />}
          >
            <Region />
          </Suspense>
        </Section>

        <Section
          title="Back up"
          description="Download your whole library as one file: shows, watched episodes, movies, ratings and lists. The library lives only in a database file on this computer, so keep a copy somewhere safe."
        >
          <a
            href="/api/export"
            download
            className="inline-block rounded-full bg-ink px-5 py-2 text-sm font-semibold text-bg hover:opacity-90"
          >
            Download backup
          </a>
        </Section>

        <Section
          title="Import"
          description={
            <>
              Restore an Ahmed Show Tracker backup (.json), or bring in your TV Time history:
              either the series and movies .json files from a “TV Time Out”
              export, or the .csv files from TV Time&apos;s own data export.
              Choose several files at once if you like. You&apos;ll see what
              was found before anything changes. Shows TV Time lists as
              “not started yet” are saved as “For later”.
            </>
          }
        >
          <ImportPanel />
        </Section>
      </div>
    </>
  );
}
