import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ListMenu } from "@/components/ListMenu";
import { MediaHero } from "@/components/MediaHero";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ProgressBar } from "@/components/ProgressBar";
import { SeasonList } from "@/components/SeasonList";
import { SpecialsToggle } from "@/components/SpecialsToggle";
import { StatusControl } from "@/components/StatusControl";
import { TitleExtras } from "@/components/TitleExtras";
import { formatDuration } from "@/lib/dates";
import { getShowPage } from "@/lib/library";
import { getListMembership } from "@/lib/lists";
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
  const [data, lists] = await Promise.all([
    getShowPage(userId, showId),
    getListMembership(userId, "show", showId),
  ]);
  if (!data) notFound();
  const { show, status, seasons } = data;

  const aired = seasons.flatMap((s) => s.episodes).filter((e) => e.aired);
  const watched = aired.filter((e) => e.watched).length;

  return (
    <article>
      <title>{`${show.name} · Ahmed Show Tracker`}</title>
      <MediaHero
        title={show.name}
        posterPath={show.posterPath}
        backdropPath={show.backdropPath}
        facts={[
          show.firstAirDate?.slice(0, 4),
          show.tmdbStatus,
          show.networks.slice(0, 2).join(", "),
        ]}
        score={show.voteAverage}
        votes={show.voteCount}
        genres={show.genres}
      >
        <StatusControl showId={show.id} showName={show.name} status={status} />
        <div className="flex flex-wrap items-center gap-2">
          <FavoriteButton kind="show" id={show.id} favorite={data.favorite} />
          <ListMenu kind="show" id={show.id} lists={lists} />
        </div>
      </MediaHero>

      {show.overview && (
        <p className="mb-8 max-w-3xl leading-relaxed">{show.overview}</p>
      )}

      {aired.length > 0 && (
        <div className="mb-6 max-w-md space-y-1.5">
          <ProgressBar watched={watched} total={aired.length} />
          <p className="text-xs text-muted">
            {watched} of {aired.length} aired episodes watched
            {data.minutesLeft > 0 && ` · ${formatDuration(data.minutesLeft)} left`}
          </p>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
          Episodes
        </h2>
        {data.hasSpecials && status !== null && (
          <SpecialsToggle showId={show.id} include={data.includeSpecials} />
        )}
      </div>
      <SeasonList showId={show.id} seasons={seasons} />

      <div className="mt-10">
        <Suspense fallback={<PageSkeleton rows={2} />}>
          <TitleExtras kind="show" id={show.id} />
        </Suspense>
      </div>
    </article>
  );
}
