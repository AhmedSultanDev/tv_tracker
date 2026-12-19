import Image from "next/image";
import { posterUrl } from "@/lib/tmdb";

export function Poster({
  path,
  name,
  sizes,
  className = "",
}: {
  path: string | null;
  name: string;
  /** Rendered width hint for the browser, e.g. "160px". */
  sizes: string;
  className?: string;
}) {
  const url = posterUrl(path);
  return (
    <div
      className={`relative aspect-[2/3] overflow-hidden rounded-lg bg-line ${className}`}
    >
      {url ? (
        <Image src={url} alt="" fill sizes={sizes} className="object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center p-2 text-center text-xs text-muted">
          {name}
        </div>
      )}
    </div>
  );
}
