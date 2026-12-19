import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MediaHero } from "@/components/MediaHero";
import { MovieControl } from "@/components/MovieControl";
import { PageSkeleton } from "@/components/PageSkeleton";
import { formatDate } from "@/lib/dates";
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

const watchedFormat = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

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
  const data = await getMoviePage(userId, movieId);
  if (!data) notFound();
  const { movie, status, watchedAt } = data;

  return (
    <article>
      <title>{`${movie.title} · Cue`}</title>
      <MediaHero
        title={movie.title}
        posterPath={movie.posterPath}
        backdropPath={movie.backdropPath}
        facts={[
          movie.releaseDate ? formatDate(movie.releaseDate) : "Release date not announced",
          formatRuntime(movie.runtime),
          movie.tmdbStatus !== "Released" ? movie.tmdbStatus : null,
        ]}
        genres={movie.genres}
      >
        <MovieControl movieId={movie.id} status={status} />
        {status === "WATCHED" && watchedAt && (
          <p className="text-sm text-muted">
            Watched on {watchedFormat.format(watchedAt)}
          </p>
        )}
      </MediaHero>

      {movie.overview && (
        <p className="max-w-3xl leading-relaxed">{movie.overview}</p>
      )}
    </article>
  );
}
