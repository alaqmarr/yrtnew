"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Destination } from "../domain/destination.entity";
import DestinationCard from "./DestinationCard";
import { Compass } from "lucide-react";

interface DestinationsCatalogClientProps {
  destinations: Destination[];
}

export default function DestinationsCatalogClient({ destinations }: DestinationsCatalogClientProps) {
  const searchParams = useSearchParams();
  const type = searchParams.get("type") || "";

  const filtered = useMemo(() => {
    if (type === "domestic") return destinations.filter((d) => d.is_domestic);
    if (type === "international") return destinations.filter((d) => !d.is_domestic);
    return destinations;
  }, [destinations, type]);

  return (
    <>
      {/* Page Header */}
      <div className="text-center max-w-4xl mx-auto space-y-3">
        <h1 className="text-4xl sm:text-5xl xl:text-6xl font-black text-slate-950 tracking-tight">
          Where Do You Want to Journey Next?
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto">
          From the serene snows of Kashmir to the tropical cliffs of Bali and futuristic skylines of Dubai, discover our curated holiday destinations with private ground transport and curated hotels.
        </p>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
          <Link
            href="/destinations"
            className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors tabular-nums ${
              !type
                ? "bg-slate-900 text-white shadow"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            All Destinations ({destinations.length})
          </Link>
          <Link
            href="/destinations?type=domestic"
            className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
              type === "domestic"
                ? "bg-amber-500 text-slate-950 font-bold shadow"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            Domestic (India)
          </Link>
          <Link
            href="/destinations?type=international"
            className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
              type === "international"
                ? "bg-cyan-600 text-white shadow"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            International Wonders
          </Link>
        </div>
      </div>

      {/* Full-Width Grid of Destinations */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-4 gap-6 w-full">
        {filtered.map((destination) => (
          <DestinationCard key={destination.id} destination={destination} />
        ))}
      </div>
    </>
  );
}
