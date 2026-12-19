import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EpisodeWatchButton } from "@/components/EpisodeWatchButton";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ReactionEditor } from "@/components/ReactionEditor";
import { WatchLog } from "@/components/WatchLog";
import { episodeCode, formatDate, localDate, today } from "@/lib/dates";
import { getEpisodePage } from "@/lib/library";
import { ensureShow } from "@/lib/sync";
import { getShowExtras, posterUrl, TmdbError } from "@/lib/tmdb";
import { getCurrentUserId, getSettings } from "@/lib/user";

type Params = Promise<{ id: string; season: string; number: string }>;

export default function EpisodePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSkeleton rows={4} />}>
      <Episode params={params} />
    </Suspense>
  );
}

/** Character names for the favourite-character picker. Empty if unavailable. */
async function characterNames(showId: number, region: string) {
  try {
    const { cast } = await getShowExtras(showId, region);
    return [...new Set(cast.map((c) => c.character).filter(Boolean))].slice(0, 12);
  } catch {
    return [];
  }
}

async function Episode({ params }: { params: Params }) {
  const { id, season: seasonText, number: numberText } = await params;
  if (![id, seasonText, numberText].every((t) => /^\d{1,9}$/.test(t))) notFound();
  const showId = Number(id);
  const season = Number(seasonText);
  const number = Number(numberText);

  const userId = await getCurrentUserId();
  try {
    await ensureShow(showId);
  } catch (error) {
    if (error instanceof TmdbError && error.status === 404) notFound();
    throw error;
  }
  const data = await getEpisodePage(userId, showId, season, number);
  if (!data) notFound();
  const { episode, show, record } = data;

  const characters = record
    ? await characterNames(showId, (await getSettings(userId)).region)
    : [];
  const title = episode.name || `Episode ${episode.number}`;
  const still = posterUrl(episode.stillPath, "w780");
  const link = (n: number) => `/show/${showId}/episode/${season}/${n}`;

  return (
    <article className="mx-auto max-w-3xl">
      <title>{`${show.name} ${episodeCode(season, number)} · Ahmed Show Tracker`}</title>
      <p className="mb-4 text-sm">
        <Link href={`/show/${showId}`} className="text-muted hover:text-ink hover:underline">
          ← {show.name}
        </Link>
      </p>

      {still && (
        <div className="relative mb-6 aspect-video overflow-hidden rounded-xl bg-line">
          <Image
            src={still}
            alt=""
            fill
            priority
            sizes="(min-width: 768px) 768px, 100vw"
            className="object-cover"
          />
        </div>
      )}

      <p className="font-mono text-sm text-accent">{episodeCode(season, number)}</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted">
        {formatDate(episode.airDate)}
        {episode.runtime ? ` · ${episode.runtime} min` : ""}
      </p>
      {episode.overview && (
        <p className="mt-5 leading-relaxed">{episode.overview}</p>
      )}

      <section className="mt-8 space-y-5 rounded-xl border border-line bg-surface p-5">
        {record && (
          <WatchLog
            kind="episode"
            id={episode.id}
            date={localDate(record.watchedAt)}
            count={record.count}
            today={today()}
          />
        )}
        <EpisodeWatchButton
          episodeId={episode.id}
          watched={record !== null}
          aired={episode.aired}
        />
      </section>

      {record && (
        <section className="mt-4 rounded-xl border border-line bg-surface p-5">
          <ReactionEditor
            kind="episode"
            id={episode.id}
            rating={record.rating}
            emotion={record.emotion}
            favoriteCharacter={record.favoriteCharacter}
            characters={characters}
          />
        </section>
      )}

      <nav className="mt-8 flex justify-between gap-4 text-sm" aria-label="Episodes">
        {data.previous !== null ? (
          <Link href={link(data.previous)} className="text-muted hover:text-ink hover:underline">
            ← {episodeCode(season, data.previous)}
          </Link>
        ) : (
          <span />
        )}
        {data.next !== null && (
          <Link href={link(data.next)} className="text-muted hover:text-ink hover:underline">
            {episodeCode(season, data.next)} →
          </Link>
        )}
      </nav>
    </article>
  );
}
