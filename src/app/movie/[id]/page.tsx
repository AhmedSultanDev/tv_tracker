import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ListMenu } from "@/components/ListMenu";
import { MediaHero } from "@/components/MediaHero";
import { MovieControl } from "@/components/MovieControl";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ReactionEditor } from "@/components/ReactionEditor";
import { TitleExtras } from "@/components/TitleExtras";
import { WatchLog } from "@/components/WatchLog";
import { formatDate, localDate, today } from "@/lib/dates";
import { getListMembership } from "@/lib/lists";
import { getMoviePage } from "@/lib/movies";
import { ensureMovie } from "@/lib/sync";
import { TmdbError } from "@/lib/tmdb";
import { getCurrentUserId } from "@/lib/user";

type Params = Promise<{ id: string }>;

export default function MoviePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSkeleton rows={3} />}>
      <Movie params={params} />
    </Suspense>
  );
}

function formatRuntime(minutes: number | null) {
  if (!minutes) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

async function Movie({ params }: { params: Params }) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const movieId = Number(id);

  const userId = await getCurrentUserId();
  try {
    await ensureMovie(movieId);
  } catch (error) {
    if (error instanceof TmdbError && error.status === 404) notFound();
    throw error;
  }
  const [data, lists] = await Promise.all([
    getMoviePage(userId, movieId),
    getListMembership(userId, "movie", movieId),
  ]);
  if (!data) notFound();
  const { movie, status, watchedAt } = data;

  return (
    <article>
      <title>{`${movie.title} · Ahmed Show Tracker`}</title>
      <MediaHero
        title={movie.title}
        posterPath={movie.posterPath}
        backdropPath={movie.backdropPath}
        facts={[
          movie.releaseDate ? formatDate(movie.releaseDate) : "Release date not announced",
          formatRuntime(movie.runtime),
          movie.tmdbStatus !== "Released" ? movie.tmdbStatus : null,
        ]}
        score={movie.voteAverage}
        votes={movie.voteCount}
        genres={movie.genres}
      >
        <MovieControl movieId={movie.id} status={status} />
        <div className="flex flex-wrap items-center gap-2">
          <FavoriteButton kind="movie" id={movie.id} favorite={data.favorite} />
          <ListMenu kind="movie" id={movie.id} lists={lists} />
        </div>
      </MediaHero>

      {movie.overview && (
        <p className="max-w-3xl leading-relaxed">{movie.overview}</p>
      )}

      {status === "WATCHED" && (
        <section className="mt-8 max-w-3xl space-y-6 rounded-xl border border-line bg-surface p-5">
          {watchedAt && (
            <WatchLog
              kind="movie"
              id={movie.id}
              date={localDate(watchedAt)}
              count={data.watchCount}
              today={today()}
            />
          )}
          <ReactionEditor
            kind="movie"
            id={movie.id}
            rating={data.rating}
            emotion={data.emotion}
          />
        </section>
      )}

      <div className="mt-10">
        <Suspense fallback={<PageSkeleton rows={2} />}>
          <TitleExtras kind="movie" id={movie.id} />
        </Suspense>
      </div>
    </article>
  );
}
