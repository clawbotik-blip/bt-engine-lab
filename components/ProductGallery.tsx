"use client";

import { useState } from "react";
import Image from "next/image";

interface Props {
  images: string[];
  /** Product name, used for the image descriptions. */
  name: string;
  /** Show the whole photo (product shots on a plain background) instead of cropping it to fill. */
  contain?: boolean;
}

/** Main product photo with a thumbnail row when there is more than one photo. */
export default function ProductGallery({ images, name, contain = false }: Props) {
  const [selected, setSelected] = useState(0);
  const current = images[selected] ?? images[0];
  const fit = contain ? "object-contain p-4" : "object-cover";

  return (
    <div className="space-y-4">
      <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-white border border-slate-100">
        <Image
          key={current}
          src={current}
          alt={images.length > 1 ? `${name}, photo ${selected + 1} of ${images.length}` : name}
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          className={fit}
          priority
        />
      </div>

      {images.length > 1 && (
        <ul className="flex flex-wrap gap-3" role="list" aria-label={`${name} photos`}>
          {images.map((src, i) => {
            const active = i === selected;
            return (
              <li key={src}>
                <button
                  type="button"
                  onClick={() => setSelected(i)}
                  aria-label={`Show photo ${i + 1} of ${images.length}`}
                  aria-pressed={active}
                  className={`relative block h-16 w-20 overflow-hidden rounded-lg border-2 bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2 ${
                    active ? "border-cyan-500" : "border-slate-200 hover:border-slate-400"
                  }`}
                >
                  <Image src={src} alt="" fill sizes="80px" className={contain ? "object-contain p-1" : "object-cover"} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
