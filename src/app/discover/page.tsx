import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { AddShowButton } from "@/components/AddShowButton";
import { MovieButton } from "@/components/MovieButton";
import { PageSkeleton } from "@/components/PageSkeleton";
import { ShowCard, ShowRow } from "@/components/ShowCard";
import { today } from "@/lib/dates";
import { getLibrary } from "@/lib/library";
import { getMovieStatuses } from "@/lib/movies";
import type { MovieStatus } from "@/lib/statuses";
import {
  listMovies,
  listShows,
  showRecommendations,
  trendingMovies,
  trendingShows,
  type TmdbMovieSummary,
  type TmdbShowSummary,
} from "@/lib/tmdb";
import { getCurrentUserId } from "@/lib/user";

export const metadata: Metadata = { title: "Discover" };

export default function DiscoverPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Discover</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Discover />
      </Suspense>
    </>
  );
}

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">
        {title}
      </h2>
      <ShowRow>{children}</ShowRow>
    </section>
  );
}

function Shows({
  title,
  shows,
  followed,
}: {
  title: string;
  shows: TmdbShowSummary[];
  followed: Set<number>;
}) {
  if (shows.length === 0) return null;
  return (
    <Row title={title}>
      {shows.map((show) => (
        <ShowCard
          key={show.id}
          href={`/show/${show.id}`}
          name={show.name}
          posterPath={show.poster_path}
          score={show.vote_average}
          votes={show.vote_count}
        >
          <AddShowButton showId={show.id} inLibrary={followed.has(show.id)} />
        </ShowCard>
      ))}
    </Row>
  );
}

function Movies({
  title,
  movies,
  statuses,
}: {
  title: string;
  movies: TmdbMovieSummary[];
  statuses: Map<number, MovieStatus>;
}) {
  if (movies.length === 0) return null;
  return (
    <Row title={title}>
      {movies.map((movie) => (
        <ShowCard
          key={movie.id}
          href={`/movie/${movie.id}`}
          name={movie.title}
          posterPath={movie.poster_path}
          score={movie.vote_average}
          votes={movie.vote_count}
        >
          <MovieButton movieId={movie.id} status={statuses.get(movie.id) ?? null} />
        </ShowCard>
      ))}
    </Row>
  );
}

async function Discover() {
  const userId = await getCurrentUserId();
  const [library, statuses] = await Promise.all([
    getLibrary(userId),
    getMovieStatuses(userId),
  ]);
  const followed = new Set(library.map((s) => s.showId));

  // Suggestions seeded by the two shows the user was most recently active on.
  const seeds = library
    .filter((s) => s.status === "WATCHING")
    .sort(
      (a, b) =>
        (b.lastWatchedAt ?? b.addedAt).getTime() -
        (a.lastWatchedAt ?? a.addedAt).getTime(),
    )
    .slice(0, 2);

  const [
    suggestions,
    trendingTv,
    trendingFilm,
    onAir,
    popularTv,
    inCinemas,
    upcoming,
    topTv,
    topFilm,
  ] = await Promise.all([
    Promise.all(seeds.map((s) => showRecommendations(s.showId))),
    trendingShows(),
    trendingMovies(),
    listShows("on_the_air"),
    listShows("popular"),
    listMovies("now_playing"),
    listMovies("upcoming"),
    listShows("top_rated"),
    listMovies("top_rated"),
  ]);
  const now = today();

  return (
    <div className="space-y-9">
      {seeds.map((seed, i) => (
        <Shows
          key={seed.showId}
          title={`Because you watch ${seed.name}`}
          shows={suggestions[i].filter((s) => !followed.has(s.id))}
          followed={followed}
        />
      ))}
      <Shows title="Trending shows" shows={trendingTv} followed={followed} />
      <Movies title="Trending movies" movies={trendingFilm} statuses={statuses} />
      <Shows title="Airing now" shows={onAir} followed={followed} />
      <Movies title="In cinemas" movies={inCinemas} statuses={statuses} />
      <Movies
        title="Coming soon"
        movies={upcoming.filter((m) => (m.release_date ?? "") > now)}
        statuses={statuses}
      />
      <Shows title="Popular shows" shows={popularTv} followed={followed} />
      <Shows title="Top-rated shows" shows={topTv} followed={followed} />
      <Movies title="Top-rated movies" movies={topFilm} statuses={statuses} />
    </div>
  );
}
