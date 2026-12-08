"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Tour } from "../domain/tour.entity";
import { Destination } from "@/modules/destinations/domain/destination.entity";
import TourCard from "./TourCard";
import { Compass, Search, Filter, X, MapPin } from "lucide-react";

interface ToursCatalogClientProps {
  tours: Tour[];
  destinations: Destination[];
}

const CATEGORIES = [
  "All",
  "International Holidays",
  "Domestic Holidays",
  "Honeymoon & Family",
  "Luxury & Family",
  "Honeymoon & Romance",
];

const PAGE_SIZE = 24;

export default function ToursCatalogClient({ tours, destinations }: ToursCatalogClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const category = searchParams.get("category") || "";
  const destinationSlug = searchParams.get("destination") || "";
  const search = searchParams.get("q") || "";

  const [queryInput, setQueryInput] = useState(search);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const buildUrl = (nextCat: string, nextDest: string, nextQ: string) => {
    const params = new URLSearchParams();
    if (nextCat && nextCat !== "All") params.set("category", nextCat);
    if (nextDest) params.set("destination", nextDest);
    if (nextQ.trim()) params.set("q", nextQ.trim());
    const qs = params.toString();
    return qs ? `/tours?${qs}` : "/tours";
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setVisibleCount(PAGE_SIZE);
    router.replace(buildUrl(category, destinationSlug, queryInput), { scroll: false });
  };

  const selectedDest = useMemo(
    () => destinations.find((d) => d.slug === destinationSlug),
    [destinations, destinationSlug]
  );

  const filteredTours = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    const catLower = category && category !== "All" ? category.toLowerCase() : "";

    return tours.filter((t) => {
      if (catLower && !t.category.toLowerCase().includes(catLower)) {
        return false;
      }
      if (destinationSlug) {
        const matchesId = selectedDest ? t.destination_id === selectedDest.id : false;
        const matchesName = selectedDest
          ? (t.destination_name || "").toLowerCase() === selectedDest.name.toLowerCase()
          : false;
        if (!matchesId && !matchesName) return false;
      }
      if (qLower) {
        const hay = `${t.title} ${t.subtitle || ""} ${t.overview} ${t.destination_name || ""}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [tours, category, destinationSlug, selectedDest, search]);

  const displayedTours = filteredTours.slice(0, visibleCount);
  const hasMore = filteredTours.length > visibleCount;

  return (
    <>
      {/* Header */}
      <div className="text-center max-w-4xl mx-auto space-y-3">
        <h1 className="text-4xl sm:text-5xl xl:text-6xl font-black text-slate-950 tracking-tight">
          Discover Handcrafted Tour Packages
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto">
          Every package features verified boutique accommodations, private chauffeured transfers, daily gourmet meals, guided excursions, and 24/7 dedicated on-tour concierge.
        </p>
      </div>

      {/* Full-Width Filter & Search Bar */}
      <div className="w-full bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80 space-y-5">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search destinations, itineraries, or package titles..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm transition-colors shrink-0"
          >
            Search Tours
          </button>
        </form>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-4">
          <span className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" aria-hidden="true" /> Categories:
          </span>
          {CATEGORIES.map((cat) => {
            const isSelected = (!category && cat === "All") || category === cat;
            return (
              <Link
                key={cat}
                href={buildUrl(cat, destinationSlug, queryInput)}
                onClick={() => setVisibleCount(PAGE_SIZE)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                  isSelected
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat}
              </Link>
            );
          })}
        </div>

        {/* Destination Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" /> Destinations:
          </span>
          <Link
            href={buildUrl(category, "", queryInput)}
            onClick={() => setVisibleCount(PAGE_SIZE)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              !destinationSlug
                ? "bg-amber-100 text-amber-800 border border-amber-300"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            All Regions
          </Link>
          {destinations.map((d) => {
            const isSelected = destinationSlug === d.slug;
            return (
              <Link
                key={d.id}
                href={buildUrl(category, d.slug, queryInput)}
                onClick={() => setVisibleCount(PAGE_SIZE)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  isSelected
                    ? "bg-amber-100 text-amber-800 border border-amber-300 font-bold"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                {d.name}
              </Link>
            );
          })}
        </div>

        {/* Active Filters Summary */}
        {(category || destinationSlug || search) && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular-nums">
                Showing {filteredTours.length} {filteredTours.length === 1 ? "package" : "packages"}
              </span>
              {category && <span className="font-semibold text-slate-800">Category: {category}</span>}
              {destinationSlug && <span className="font-semibold text-slate-800">Destination: {selectedDest?.name || destinationSlug}</span>}
              {search && <span className="font-semibold text-slate-800">Search: &quot;{search}&quot;</span>}
            </div>

            <Link
              href="/tours"
              onClick={() => {
                setQueryInput("");
                setVisibleCount(PAGE_SIZE);
              }}
              className="inline-flex items-center gap-1 text-rose-600 hover:underline font-semibold"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" /> Clear Filters
            </Link>
          </div>
        )}
      </div>

      {/* Package Cards Grid */}
      {displayedTours.length > 0 ? (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-4 gap-6 w-full">
            {displayedTours.map((tour) => (
              <TourCard key={tour.id} tour={tour} />
            ))}
          </div>

          {hasMore && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="px-6 py-3 rounded-xl text-sm font-bold bg-white border border-slate-200 text-slate-900 hover:border-amber-400 hover:bg-amber-50/40 transition-colors shadow-xs tabular-nums"
              >
                Load More Packages ({filteredTours.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-16 text-center space-y-4 border border-slate-200/80 max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <Compass className="w-8 h-8" aria-hidden="true" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">No Tours Found</h3>
          <p className="text-xs sm:text-sm text-slate-500">
            We couldn&apos;t find packages matching your current filter selection. Try changing the category or destination.
          </p>
          <Link
            href="/tours"
            onClick={() => {
              setQueryInput("");
              setVisibleCount(PAGE_SIZE);
            }}
            className="inline-block px-6 py-2.5 rounded-full text-xs font-semibold bg-slate-900 text-white hover:bg-amber-600 transition-colors"
          >
            Reset Filters
          </Link>
        </div>
      )}
    </>
  );
}
