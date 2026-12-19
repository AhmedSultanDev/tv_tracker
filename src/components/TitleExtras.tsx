import Image from "next/image";
import { getMovieExtras, getShowExtras, posterUrl, type Provider } from "@/lib/tmdb";
import { getCurrentUserId, getSettings } from "@/lib/user";

const regionName = new Intl.DisplayNames(["en"], { type: "region" });

function Providers({ title, items }: { title: string; items: Provider[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="mb-1.5 text-xs text-muted">{title}</h3>
      <ul className="flex flex-wrap gap-2">
        {items.map((p) => {
          const logo = posterUrl(p.logoPath, "w92");
          return (
            <li
              key={p.id}
              className="flex items-center gap-2 rounded-lg border border-line bg-surface py-1 pl-1 pr-2.5 text-sm"
            >
              {logo && (
                <Image src={logo} alt="" width={28} height={28} className="rounded-md" />
              )}
              {p.name}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const heading = "mb-3 text-sm font-semibold uppercase tracking-wider text-muted";

/** Where to watch and main cast for a show or movie. */
export async function TitleExtras({
  kind,
  id,
}: {
  kind: "show" | "movie";
  id: number;
}) {
  const userId = await getCurrentUserId();
  const { region } = await getSettings(userId);
  let extras;
  try {
    extras =
      kind === "show"
        ? await getShowExtras(id, region)
        : await getMovieExtras(id, region);
  } catch {
    // Extras are a bonus: the page is still useful without them.
    return null;
  }
  const { watch, cast } = extras;
  const anywhere =
    watch.stream.length + watch.free.length + watch.rent.length + watch.buy.length > 0;

  return (
    <div className="space-y-8">
      <section>
        <h2 className={heading}>Where to watch</h2>
        {anywhere ? (
          <div className="space-y-3">
            <Providers title="Stream" items={watch.stream} />
            <Providers title="Free" items={watch.free} />
            <Providers title="Rent" items={watch.rent} />
            <Providers title="Buy" items={watch.buy} />
          </div>
        ) : (
          <p className="text-sm text-muted">
            No streaming options listed for {regionName.of(region) ?? region}.
          </p>
        )}
        <p className="mt-3 text-xs text-muted">
          {regionName.of(region) ?? region} · Streaming data from JustWatch.{" "}
          <a href="/settings" className="underline underline-offset-2 hover:text-ink">
            Change country
          </a>
        </p>
      </section>

      {cast.length > 0 && (
        <section>
          <h2 className={heading}>Cast</h2>
          <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3">
            {cast.map((c) => {
              const photo = posterUrl(c.profilePath, "w185");
              return (
                <li key={c.id} className="w-24 shrink-0 text-sm">
                  <div className="relative mb-1.5 aspect-[2/3] overflow-hidden rounded-lg bg-line">
                    {photo && (
                      <Image src={photo} alt="" fill sizes="96px" className="object-cover" />
                    )}
                  </div>
                  <p className="line-clamp-2 font-medium leading-snug">{c.name}</p>
                  <p className="line-clamp-2 text-xs text-muted">{c.character}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
