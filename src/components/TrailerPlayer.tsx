"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * A trailer that only contacts YouTube once it is played: until then it is
 * just a still image with a play button.
 */
export function TrailerPlayer({
  videoKey,
  title,
}: {
  /** YouTube video id. */
  videoKey: string;
  title: string;
}) {
  const [playing, setPlaying] = useState(false);
  const id = encodeURIComponent(videoKey);

  return (
    <div className="relative aspect-video w-full max-w-3xl overflow-hidden rounded-xl border border-line bg-black">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 size-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Play ${title}`}
          className="group absolute inset-0 size-full"
        >
          <Image
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
            alt=""
            fill
            sizes="(min-width: 768px) 768px, 100vw"
            className="object-cover opacity-80 transition-opacity group-hover:opacity-100"
          />
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-16 place-items-center rounded-full bg-black/70 text-white ring-1 ring-white/30 transition-transform group-hover:scale-105">
              <svg viewBox="0 0 16 16" className="ml-0.5 size-6 fill-current" aria-hidden>
                <path d="M4 2.5v11l9-5.5-9-5.5z" />
              </svg>
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
