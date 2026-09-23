"use client";

import { useState } from "react";
import Image from "next/image";
import { limitProductGallery } from "@/lib/products/gallery";

export function ProductGallery({
  images,
  alt,
  discountPercent = 0,
  discountLabel,
}: {
  images: string[];
  alt: string;
  discountPercent?: number;
  discountLabel?: string;
}) {
  const urls = limitProductGallery(images);
  const [active, setActive] = useState(0);
  const current = urls[Math.min(active, Math.max(urls.length - 1, 0))] ?? urls[0];
  const discount = Number(discountPercent) || 0;

  if (!current) {
    return (
      <div className="mx-auto aspect-square w-full max-w-[320px] rounded-[26px] bg-[#fbf9ff] ring-1 ring-ajeeb-border/40 sm:max-w-none" />
    );
  }

  function go(delta: number) {
    setActive((index) => (index + delta + urls.length) % urls.length);
  }

  return (
    <div className="mx-auto max-w-[320px] space-y-3 sm:max-w-none">
      <div className="relative aspect-square overflow-hidden rounded-[26px] bg-[#fbf9ff] shadow-[0_16px_40px_rgba(45,17,84,0.08)] ring-1 ring-ajeeb-border/50">
        <Image
          src={current}
          alt={alt}
          fill
          sizes="(max-width: 768px) 320px, 520px"
          className="object-contain p-5 sm:p-8"
          unoptimized={!current.includes("supabase.co")}
          priority
        />
        {discount > 0 && (
          <span className="absolute start-4 top-4 rounded-full bg-ajeeb px-3 py-1 text-xs font-extrabold text-white shadow-sm">
            {discountLabel ?? `${discount}% off`}
          </span>
        )}
        {urls.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous image"
              className="absolute start-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-lg font-bold text-ajeeb shadow-sm ring-1 ring-ajeeb-border/60 hover:bg-white"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next image"
              className="absolute end-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-lg font-bold text-ajeeb shadow-sm ring-1 ring-ajeeb-border/60 hover:bg-white"
            >
              ›
            </button>
          </>
        )}
      </div>
      {urls.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {urls.map((url, index) => (
            <button
              key={url}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`${alt} ${index + 1}`}
              className={`relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl bg-white ring-2 transition ${
                index === active ? "ring-ajeeb" : "ring-ajeeb-border/40 hover:ring-ajeeb/40"
              }`}
            >
              <Image
                src={url}
                alt=""
                fill
                sizes="72px"
                className="object-cover"
                unoptimized={!url.includes("supabase.co")}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
