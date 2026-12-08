"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Branch } from "../domain/branch.entity";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  ExternalLink,
  User,
  Navigation,
  Globe2,
  Building2,
  X,
} from "lucide-react";
import WhatsAppIcon from "@/shared/components/WhatsAppIcon";
import {
  getBranchMapEmbedUrl,
  getBranchDirectionsUrl,
  getMapboxAccessToken,
  getMapboxStaticMapUrl,
} from "../utils/map-url";
import {
  Coordinates,
  getBranchCoordinates,
  getDirectNavigationUrl,
} from "../utils/geo";

const MapboxBranchMap = dynamic(() => import("./MapboxBranchMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center gap-2 text-slate-300">
      <MapPin className="w-6 h-6 text-amber-400" aria-hidden="true" />
      <span className="text-[11px] font-semibold">Initializing Mapbox…</span>
    </div>
  ),
});
import { normalizeKey } from "@/shared/lib/display-dedupe";

interface BranchCardProps {
  branch: Branch;
  distanceFormatted?: string;
  estimatedDriveTime?: string;
  isClosest?: boolean;
  userCoords?: Coordinates | null;
}

export default function BranchCard({
  branch,
  distanceFormatted,
  estimatedDriveTime,
  isClosest = false,
  userCoords,
}: BranchCardProps) {
  const [showMap, setShowMap] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [staticImgFailed, setStaticImgFailed] = useState(false);
  const isHQ = branch.branch_type === "Head Office";
  const isIntl = Boolean(branch.is_international);
  const branchCoords = getBranchCoordinates(branch);
  const hasMapbox = Boolean(getMapboxAccessToken() && branchCoords);
  const staticMapUrl = branchCoords
    ? getMapboxStaticMapUrl(branchCoords, {
        pinColor: isIntl ? "0891b2" : "f59e0b",
      })
    : null;
  const topRightLabel = isIntl ? branch.country : branch.state;
  const showTopRightLabel =
    Boolean(topRightLabel?.trim()) &&
    normalizeKey(topRightLabel) !== normalizeKey(branch.city);
  const mapEmbedUrl = getBranchMapEmbedUrl(branch);
  const directionsUrl = userCoords
    ? getDirectNavigationUrl(userCoords, branch)
    : getBranchDirectionsUrl(branch);
  const phoneClean = branch.phone.replace(/[^0-9]/g, "");

  return (
    <div
      className={`group rounded-3xl overflow-hidden flex flex-col justify-between transition-shadow duration-300 h-full ${
        isClosest
          ? "bg-white border-2 border-amber-500 shadow-2xl ring-4 ring-amber-400/25"
          : isHQ
          ? "bg-white border-2 border-amber-400/90 shadow-xl ring-4 ring-amber-400/10 hover:shadow-2xl"
          : isIntl
          ? "bg-white border-2 border-cyan-400/80 shadow-lg ring-4 ring-cyan-400/10 hover:shadow-2xl"
          : "bg-white border border-slate-200/90 shadow-card hover:shadow-card-hover hover:border-amber-400/60"
      }`}
    >
      <div>
        {/* 1. CLICK-TO-LOAD MAPBOX MAP FACADE (Zero eager WebGL/JS cost on initial page load) */}
        <div className="relative w-full h-44 sm:h-48 bg-slate-900 overflow-hidden border-b border-slate-200/80">
          {showMap ? (
            hasMapbox && branchCoords ? (
              <MapboxBranchMap
                mode="single"
                branch={branch}
                coords={branchCoords}
              />
            ) : (
              <>
                {!mapLoaded && (
                  <div className="absolute inset-0 bg-slate-100 flex flex-col items-center justify-center space-y-2 z-0">
                    <MapPin className="w-6 h-6 text-amber-600" aria-hidden="true" />
                    <span className="text-[11px] font-bold text-slate-500">
                      Loading {branch.city} map…
                    </span>
                  </div>
                )}
                <iframe
                  src={mapEmbedUrl}
                  title={`${branch.city} Branch Office Location Map`}
                  onLoad={() => setMapLoaded(true)}
                  className="w-full h-full border-0 relative z-10"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </>
            )
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950/80 relative flex flex-col justify-end">
              {staticMapUrl && !staticImgFailed && (
                <img
                  src={staticMapUrl}
                  alt={`${branch.city} branch Mapbox preview`}
                  loading="lazy"
                  decoding="async"
                  onError={() => setStaticImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-slate-950/35 pointer-events-none" />

              <div className="card-frost-dock px-3.5 py-2.5 flex items-center justify-between gap-2 z-20">
                <button
                  type="button"
                  onClick={() => setShowMap(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-white text-slate-900 hover:bg-amber-300 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <MapPin className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  <span>{hasMapbox ? "Interactive Map" : "Load Map"}</span>
                </button>

                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="card-frost-pill px-3 py-1.5 rounded-full hover:bg-amber-500 hover:text-slate-950 text-white text-[11px] font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Navigation className="w-3 h-3 text-amber-300" aria-hidden="true" />
                  <span>{userCoords ? "Direct Route" : "Directions"}</span>
                  <ExternalLink className="w-2.5 h-2.5 opacity-75" aria-hidden="true" />
                </a>
              </div>
            </div>
          )}

          {/* Top Badges (hidden while live interactive map owns top-left zoom controls) */}
          {!showMap && (
            <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none z-20">
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-black shadow-md border whitespace-nowrap ${
                  isClosest
                    ? "bg-amber-400 text-slate-950 border-amber-200 ring-2 ring-amber-300"
                    : isHQ
                    ? "bg-amber-400 text-slate-950 border-amber-200"
                    : isIntl
                    ? "bg-cyan-600 text-white border-cyan-400"
                    : "card-frost-pill text-white"
                }`}
              >
                {isClosest ? (
                  <>
                    <MapPin className="w-3 h-3 inline mr-1 -mt-0.5" aria-hidden="true" />
                    <span>Closest to You</span>
                  </>
                ) : isHQ ? (
                  <>
                    <Building2 className="w-3 h-3 inline mr-1 -mt-0.5" aria-hidden="true" />
                    {branch.branch_type}
                  </>
                ) : (
                  branch.branch_type
                )}
              </span>

              {showTopRightLabel && (
                <span className="text-[11px] font-bold text-slate-900 bg-white/95 px-3 py-1 rounded-full shadow-md border border-white flex items-center gap-1.5 whitespace-nowrap">
                  <span>{topRightLabel}</span>
                </span>
              )}
            </div>
          )}

          {/* Active Map Controls (Close preview + Directions) */}
          {showMap && (
            <>
              <button
                type="button"
                onClick={() => setShowMap(false)}
                className="card-frost-pill absolute top-3 right-3 px-2.5 py-1 rounded-full text-white hover:bg-slate-950 text-[11px] font-bold flex items-center gap-1 shadow-lg transition-colors z-20 cursor-pointer"
                title="Return to map preview"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>Close</span>
              </button>

              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="card-frost-pill absolute bottom-3 right-3 px-3 py-1 rounded-full hover:bg-amber-500 hover:text-slate-950 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-lg transition-colors z-20 whitespace-nowrap"
              >
                <Navigation className="w-3 h-3 text-amber-400" aria-hidden="true" />
                <span>{userCoords ? "Direct Route" : "Directions"}</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-75" aria-hidden="true" />
              </a>
            </>
          )}
        </div>

        {/* 2. BRANCH CONTENT AREA (Flattened — no nested bordered boxes) */}
        <div className="p-6 space-y-4">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-bold text-amber-600 flex items-center gap-1 truncate">
                  {isIntl ? (
                    <>
                      <Globe2 className="w-3.5 h-3.5 text-cyan-600 shrink-0" aria-hidden="true" />
                      <span>Global Office</span>
                    </>
                  ) : (
                    <>
                      <Building2 className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                      <span>India Network</span>
                    </>
                  )}
                </span>

                {distanceFormatted && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black shadow-2xs tabular-nums whitespace-nowrap ${
                      isClosest
                        ? "bg-amber-400 text-slate-950 border border-amber-300"
                        : "bg-slate-100 text-slate-700 border border-slate-200"
                    }`}
                  >
                    <Navigation className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                    <span>
                      {isClosest ? `Closest (${distanceFormatted})` : distanceFormatted}
                    </span>
                  </span>
                )}
              </div>

              {branch.timing && (
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1 shrink-0 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  <span>{estimatedDriveTime ? estimatedDriveTime : "Open"}</span>
                </span>
              )}
            </div>

            <h3 className="text-2xl font-black text-slate-950 tracking-tight group-hover:text-amber-600 transition-colors">
              {branch.city}
            </h3>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed pt-2 border-t border-slate-100">
            <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-normal">{branch.address}</p>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <a
                href={`tel:${phoneClean}`}
                className="hover:text-amber-600 font-bold text-slate-800 transition-colors tabular-nums"
              >
                {branch.phone}
              </a>
            </div>

            <div className="flex items-center gap-2.5 min-w-0">
              <Mail className="w-4 h-4 text-cyan-600 shrink-0" aria-hidden="true" />
              <a
                href={`mailto:${branch.email}`}
                className="hover:text-amber-600 font-medium transition-colors truncate"
              >
                {branch.email}
              </a>
            </div>

            {branch.timing && (
              <div className="flex items-center gap-2.5 text-slate-500">
                <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>{branch.timing}</span>
              </div>
            )}

            {branch.manager_name && (
              <div className="flex items-center gap-2.5 text-slate-500 pt-1">
                <User className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>
                  Branch Head: <strong className="text-slate-800">{branch.manager_name}</strong>
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. ACTION BUTTONS FOOTER */}
      <div className="p-6 pt-0 space-y-2">
        <div className="flex items-center gap-2">
          <a
            href={`https://wa.me/${phoneClean}?text=${encodeURIComponent(
              `Hi Yellow Ribbon Travels ${branch.city} branch, I would like to consult with a travel expert regarding holiday packages and flights.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-3 px-4 rounded-2xl text-xs font-bold text-white bg-brand-whatsapp hover:bg-brand-whatsappDark transition-colors shadow-md flex items-center justify-center gap-2 whitespace-nowrap min-w-0"
          >
            <WhatsAppIcon className="w-4 h-4 fill-white shrink-0" />
            <span className="truncate">WhatsApp {branch.city.split(" ")[0]}</span>
          </a>

          <a
            href={`tel:${phoneClean}`}
            className="py-3 px-3.5 rounded-2xl bg-slate-100 hover:bg-amber-50 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center transition-colors shrink-0"
            title="Call Office"
            aria-label={`Call ${branch.city} Office`}
          >
            <Phone className="w-4 h-4 text-slate-700" aria-hidden="true" />
          </a>

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-3 px-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center transition-colors shrink-0"
            title="Get Google Maps GPS Directions"
            aria-label={`Get directions to ${branch.city} branch`}
          >
            <Navigation className="w-4 h-4 text-amber-400" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
