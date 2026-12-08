"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Destination } from "../domain/destination.entity";
import { MapPin, ArrowRight } from "lucide-react";
import { dedupeLabels, normalizeKey } from "@/shared/lib/display-dedupe";

interface DestinationCardProps {
  destination: Destination;
}

export default function DestinationCard({ destination }: DestinationCardProps) {
  const [imgSrc, setImgSrc] = useState(
    destination.hero_image || "/videos/hero/poster.webp"
  );

  const typeLabel = destination.is_domestic ? "Domestic Getaway" : "International";
  const nameKey = normalizeKey(destination.name);
  const typeKey = normalizeKey(typeLabel);
  const regionText = (destination.region || "").trim();
  const regionKey = normalizeKey(regionText);
  const countryText = (destination.country || "").trim();
  const countryKey = normalizeKey(countryText);

  const showRegion =
    Boolean(regionText) && regionKey !== nameKey && regionKey !== typeKey;
  const showCountry =
    Boolean(countryText) &&
    countryKey !== nameKey &&
    countryKey !== regionKey &&
    countryKey !== typeKey;
  const showTagline =
    Boolean(destination.tagline?.trim()) &&
    normalizeKey(destination.tagline) !== nameKey;

  const attractions = dedupeLabels(
    destination.top_attractions || [],
    [destination.name, destination.country, destination.region, typeLabel],
    3
  );

  return (
    <Link
      href={`/destinations/${destination.slug}`}
      className="group relative rounded-3xl overflow-hidden shadow-card hover:shadow-card-hover transition-shadow duration-300 flex flex-col aspect-[4/5] bg-slate-900 border border-slate-200/50"
    >
      {/* Background Image with Lazy Loading & Fallback (never locks on spinner) */}
      <Image
        src={imgSrc}
        alt={destination.name}
        fill
        loading="lazy"
        decoding="async"
        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        onError={() => setImgSrc("/videos/hero/poster.webp")}
        className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
      />

      {/* Background Scrim for Text Contrast (keeps top frosted badge legible over bright skies) */}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-slate-950/30 group-hover:from-slate-950/95 transition-colors" />

      {/* Top Frosted Pills */}
      <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 z-10 min-w-0">
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-950/25 backdrop-blur-md text-white border border-white/35 shadow-xs drop-shadow-xs whitespace-nowrap shrink-0">
          {typeLabel}
        </span>
        {showRegion && (
          <span className="text-xs font-medium text-white/95 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10 shadow-xs truncate max-w-[55%]">
            {regionText}
          </span>
        )}
      </div>

      {/* Floating Frosted Glass Content Card */}
      <div className="absolute inset-x-3.5 bottom-3.5 p-4 sm:p-5 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 shadow-xl flex flex-col text-white z-10 min-w-0 transition-[background-color,border-color] duration-300 group-hover:bg-white/20 group-hover:border-white/35">
        {showCountry && (
          <div className="flex items-center gap-1.5 text-xs text-amber-300 font-semibold mb-1 drop-shadow-xs min-w-0">
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="truncate">{countryText}</span>
          </div>
        )}

        <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-1 group-hover:text-amber-300 transition-colors drop-shadow-sm truncate">
          {destination.name}
        </h3>

        {showTagline && (
          <p className="text-xs text-white/90 line-clamp-2 mb-3 leading-relaxed font-normal drop-shadow-xs">
            {destination.tagline}
          </p>
        )}

        {attractions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {attractions.map((attr, idx) => (
              <span
                key={idx}
                className="text-[10px] font-medium bg-black/30 backdrop-blur-xs px-2.5 py-0.5 rounded-full text-white/95 border border-white/15 truncate max-w-full"
              >
                {attr}
              </span>
            ))}
          </div>
        )}

        <div className="pt-2.5 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-amber-300 group-hover:text-white transition-colors">
          <span className="">Explore Tours</span>
          <div className="w-7 h-7 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center group-hover:bg-amber-300 group-hover:translate-x-1 transition-transform shadow-sm shrink-0">
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
      </div>
    </Link>
  );
}
