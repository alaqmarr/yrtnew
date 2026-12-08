"use client";

import { useState, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import { Branch } from "../domain/branch.entity";
import BranchCard from "./BranchCard";
import NearestBranchFinder from "./NearestBranchFinder";
import {
  Globe2,
  Search,
  MapPin,
  Navigation,
  X,
} from "lucide-react";
import {
  BranchWithDistance,
  Coordinates,
  UserLocation,
  getBranchCoordinates,
} from "../utils/geo";
import { getMapboxAccessToken, getMapboxMultiPinStaticUrl } from "../utils/map-url";

const MapboxBranchMap = dynamic(() => import("./MapboxBranchMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center gap-2 text-slate-300">
      <MapPin className="w-7 h-7 text-amber-400" aria-hidden="true" />
      <span className="text-xs font-semibold">Loading Interactive Mapbox Network…</span>
    </div>
  ),
});

interface BranchesViewProps {
  branches: Branch[];
}

export default function BranchesView({ branches }: BranchesViewProps) {
  const [filter, setFilter] = useState<"all" | "domestic" | "international">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [rankedBranches, setRankedBranches] = useState<BranchWithDistance[] | null>(null);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [sortByDistance, setSortByDistance] = useState<boolean>(true);
  const [showNetworkMap, setShowNetworkMap] = useState<boolean>(false);
  const [networkImgFailed, setNetworkImgFailed] = useState<boolean>(false);

  const handleRankedChange = useCallback(
    (ranked: BranchWithDistance[] | null, loc: UserLocation | null) => {
      setRankedBranches(ranked);
      setUserLocation(loc);
    },
    []
  );

  const distanceMap = useMemo(() => {
    const map = new Map<string, BranchWithDistance>();
    if (rankedBranches) {
      for (const b of rankedBranches) {
        map.set(b.id, b);
      }
    }
    return map;
  }, [rankedBranches]);

  const branchesToRender = useMemo(() => {
    if (sortByDistance && rankedBranches && rankedBranches.length > 0) {
      return rankedBranches;
    }
    return branches;
  }, [branches, rankedBranches, sortByDistance]);

  const domesticBranches = useMemo(
    () => branches.filter((b) => !b.is_international),
    [branches]
  );
  const intlBranches = useMemo(
    () => branches.filter((b) => b.is_international),
    [branches]
  );

  const displayedBranches = useMemo(() => {
    let list =
      filter === "domestic"
        ? domesticBranches
        : filter === "international"
        ? intlBranches
        : branches;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (b) =>
          b.city.toLowerCase().includes(q) ||
          b.state.toLowerCase().includes(q) ||
          b.country.toLowerCase().includes(q) ||
          b.address.toLowerCase().includes(q)
      );
    }

    return list;
  }, [branches, domesticBranches, intlBranches, filter, searchQuery]);

  const mappableBranches = useMemo(
    () =>
      displayedBranches
        .map((branch) => {
          const coords = getBranchCoordinates(branch);
          return coords ? { branch, coords } : null;
        })
        .filter((item): item is { branch: Branch; coords: Coordinates } => item !== null),
    [displayedBranches]
  );

  const hasMapbox = Boolean(getMapboxAccessToken());
  const networkStaticUrl = useMemo(
    () =>
      getMapboxMultiPinStaticUrl(
        mappableBranches.map(({ branch, coords }) => ({
          lat: coords.lat,
          lng: coords.lng,
          pinColor: branch.is_international ? "0891b2" : "f59e0b",
        }))
      ),
    [mappableBranches]
  );

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Nearest Branch Finder Spotlight & Geolocation Prompt */}
      <NearestBranchFinder
        branches={branches}
        onRankedBranchesChange={handleRankedChange}
      />

      {/* Search & Filter Controls Bar with Distance Sort Option */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white/75 backdrop-blur-md p-3 sm:p-4 rounded-3xl border border-slate-200/80 shadow-xs">
        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFilter("all")}
            className={`px-5 py-2.5 rounded-2xl text-xs font-bold transition-[color,background-color,border-color,box-shadow] shadow-xs ${
              filter === "all"
                ? "bg-slate-900/90 text-white backdrop-blur-md border border-slate-700 shadow-md scale-105"
                : "bg-white/75 hover:bg-white text-slate-700 backdrop-blur-sm border border-slate-200 hover:border-slate-300"
            }`}
          >
            All Offices ({branches.length})
          </button>

          <button
            onClick={() => setFilter("domestic")}
            className={`px-5 py-2.5 rounded-2xl text-xs font-bold transition-[color,background-color,border-color,box-shadow] shadow-xs flex items-center gap-1.5 ${
              filter === "domestic"
                ? "bg-amber-500/90 text-white backdrop-blur-md border border-amber-400 shadow-md scale-105"
                : "bg-white/75 hover:bg-white text-slate-700 backdrop-blur-sm border border-slate-200 hover:border-slate-300"
            }`}
          >
            <span>India ({domesticBranches.length})</span>
          </button>

          <button
            onClick={() => setFilter("international")}
            className={`px-5 py-2.5 rounded-2xl text-xs font-bold transition-[color,background-color,border-color,box-shadow] shadow-xs flex items-center gap-1.5 ${
              filter === "international"
                ? "bg-cyan-600/90 text-white backdrop-blur-md border border-cyan-500 shadow-md scale-105"
                : "bg-white/75 hover:bg-white text-slate-700 backdrop-blur-sm border border-slate-200 hover:border-slate-300"
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            <span>International ({intlBranches.length})</span>
          </button>

          {/* Distance Sorting Toggle if Location is available */}
          {userLocation && (
            <button
              onClick={() => setSortByDistance(!sortByDistance)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-[color,background-color,border-color,box-shadow] shadow-xs flex items-center gap-1.5 ${
                sortByDistance
                  ? "bg-amber-100 text-amber-900 border border-amber-300 shadow-sm"
                  : "bg-white/75 hover:bg-white text-slate-600 border border-slate-200"
              }`}
              title="Sort branches closest first"
            >
              <Navigation className="w-3.5 h-3.5 text-amber-600 fill-amber-600" />
              <span>{sortByDistance ? "Sorted: Closest First" : "Sort by Distance"}</span>
            </button>
          )}
        </div>

        {/* Quick Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search city, state, country..."
            className="w-full pl-9 pr-4 py-2.5 rounded-2xl border border-slate-200/80 bg-white/80 backdrop-blur-sm text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 focus:bg-white transition-[color,background-color,border-color,box-shadow] shadow-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-bold"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Interactive Global Branch Map Explorer (Mapbox Static Preview -> Live Mapbox GL on Click) */}
      {hasMapbox && mappableBranches.length > 0 && (
        <div className="rounded-3xl overflow-hidden bg-slate-900 border border-slate-200/80 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-white border-b border-slate-200/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-amber-500/10 border border-amber-300/50 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4 text-amber-600" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-black text-slate-950 truncate">
                  Global Branch Map ({mappableBranches.length} Locations)
                </h2>
                <p className="text-[11px] text-slate-500 truncate">
                  {showNetworkMap
                    ? "Select any office pin or city button to zoom in and view directions"
                    : "Preview across India, UAE, UK, and Singapore • click to launch interactive map"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowNetworkMap((prev) => !prev)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 ${
                showNetworkMap
                  ? "bg-slate-900 text-white hover:bg-slate-800"
                  : "bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-xs"
              }`}
            >
              {showNetworkMap ? (
                <>
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Collapse Map</span>
                </>
              ) : (
                <>
                  <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Launch Interactive Map</span>
                </>
              )}
            </button>
          </div>

          {showNetworkMap ? (
            <div className="w-full h-[380px] sm:h-[440px]">
              <MapboxBranchMap mode="network" branches={mappableBranches} />
            </div>
          ) : (
            <div className="relative w-full h-56 sm:h-72 bg-slate-900 overflow-hidden">
              {networkStaticUrl && !networkImgFailed ? (
                <img
                  src={networkStaticUrl}
                  alt="Mapbox global map of Yellow Ribbon Travels branch offices"
                  loading="lazy"
                  decoding="async"
                  onError={() => setNetworkImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-cyan-950" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent pointer-events-none" />
              <div className="card-frost-dock absolute inset-x-0 bottom-0 px-5 py-3 flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-white/95 truncate">
                  Amber pins: India Offices • Cyan pins: International Offices
                </span>
                <button
                  type="button"
                  onClick={() => setShowNetworkMap(true)}
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-white text-slate-900 hover:bg-amber-300 transition-colors cursor-pointer shrink-0"
                >
                  Open Live Map
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Grid of Map-Integrated Cards - Persistent DOM keeps loaded maps warm with 0ms tab shuffle */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-7 sm:gap-8 w-full">
        {branchesToRender.map((branch) => {
          const isCategoryMatch =
            filter === "all"
              ? true
              : filter === "domestic"
              ? !branch.is_international
              : branch.is_international;

          const isSearchMatch =
            !searchQuery.trim() ||
            branch.city.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
            branch.state.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
            branch.country.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
            branch.address.toLowerCase().includes(searchQuery.toLowerCase().trim());

          const isVisible = isCategoryMatch && isSearchMatch;
          const distInfo = distanceMap.get(branch.id);

          return (
            <div
              key={branch.id}
              className={isVisible ? "h-full" : "hidden"}
            >
              <BranchCard
                branch={branch}
                distanceFormatted={distInfo?.distanceFormatted}
                estimatedDriveTime={distInfo?.estimatedDriveTime}
                isClosest={distInfo?.isClosest}
                userCoords={userLocation?.coords}
              />
            </div>
          );
        })}
      </div>

      {displayedBranches.length === 0 && (
        <div className="text-center py-16 bg-white/80 backdrop-blur-md rounded-3xl border border-slate-200/80 space-y-3">
          <MapPin className="w-10 h-10 text-slate-300 mx-auto" />
          <h4 className="text-base font-bold text-slate-800">No Branch Offices Found</h4>
          <p className="text-slate-500 text-xs max-w-sm mx-auto">
            We couldn't find any branch matching "{searchQuery}". Try searching for another city or clear your search filter.
          </p>
          <button
            onClick={() => {
              setFilter("all");
              setSearchQuery("");
            }}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
}
