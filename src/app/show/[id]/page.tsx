import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/PageSkeleton";
import { MediaHero } from "@/components/MediaHero";
import { ProgressBar } from "@/components/ProgressBar";
import { SeasonList } from "@/components/SeasonList";
import { StatusControl } from "@/components/StatusControl";
import { getShowPage } from "@/lib/library";
import { ensureShow } from "@/lib/sync";
import { TmdbError } from "@/lib/tmdb";
import { getCurrentUserId } from "@/lib/user";

type Params = Promise<{ id: string }>;

export default function ShowPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSkeleton rows={6} />}>
      <Show params={params} />
    </Suspense>
  );
}

async function Show({ params }: { params: Params }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const showId = Number(id);

  const userId = await getCurrentUserId();
  try {
    await ensureShow(showId);
  } catch (error) {
    if (error instanceof TmdbError && error.status === 404) notFound();
    throw error;
  }
  const data = await getShowPage(userId, showId);
  if (!data) notFound();
  const { show, status, seasons } = data;

  const aired = seasons.flatMap((s) => s.episodes).filter((e) => e.aired);
  const watched = aired.filter((e) => e.watched).length;
  return (
    <article>
      <title>{`${show.name} · Cue`}</title>
      <MediaHero
        title={show.name}
        posterPath={show.posterPath}
        backdropPath={show.backdropPath}
        facts={[
          show.firstAirDate?.slice(0, 4),
          show.tmdbStatus,
          show.networks.slice(0, 2).join(", "),
        ]}
        genres={show.genres}
      >
        <StatusControl showId={show.id} showName={show.name} status={status} />
      </MediaHero>

      {show.overview && (
        <p className="mb-8 max-w-3xl leading-relaxed">{show.overview}</p>
      )}

      {aired.length > 0 && (
        <div className="mb-6 max-w-md space-y-1.5">
          <ProgressBar watched={watched} total={aired.length} />
          <p className="text-xs text-muted">
            {watched} of {aired.length} aired episodes watched
          </p>
        </div>
      )}

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">
        Episodes
      </h2>
      <SeasonList showId={show.id} seasons={seasons} />
    </article>
  );
}
