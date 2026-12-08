"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { Branch } from "../domain/branch.entity";
import { Coordinates } from "../utils/geo";
import { getBranchDirectionsUrl, getMapboxAccessToken } from "../utils/map-url";

interface SingleBranchMapProps {
  mode: "single";
  branch: Branch;
  coords: Coordinates;
  zoom?: number;
  className?: string;
}

interface NetworkBranchMapProps {
  mode: "network";
  branches: Array<{ branch: Branch; coords: Coordinates }>;
  className?: string;
}

export type MapboxBranchMapProps = SingleBranchMapProps | NetworkBranchMapProps;

function buildBranchPopupNode(branch: Branch): HTMLElement {
  const container = document.createElement("div");
  container.className = "p-1 space-y-1 max-w-[230px] text-slate-900 font-sans";

  const badge = document.createElement("div");
  badge.className = "text-[10px] font-bold uppercase tracking-wider text-amber-600";
  badge.textContent = branch.branch_type;
  container.appendChild(badge);

  const heading = document.createElement("div");
  heading.className = "text-sm font-black text-slate-950 leading-tight";
  heading.textContent = branch.city;
  container.appendChild(heading);

  const addr = document.createElement("p");
  addr.className = "text-[11px] text-slate-600 leading-snug";
  addr.textContent = branch.address;
  container.appendChild(addr);

  if (branch.timing) {
    const timing = document.createElement("div");
    timing.className = "text-[10px] text-slate-500 font-medium";
    timing.textContent = branch.timing;
    container.appendChild(timing);
  }

  const link = document.createElement("a");
  link.href = getBranchDirectionsUrl(branch);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.className =
    "inline-block pt-1 text-[11px] font-bold text-cyan-700 hover:underline";
  link.textContent = "Open Turn-by-Turn Directions →";
  container.appendChild(link);

  return container;
}

function fitNetworkBounds(
  map: mapboxgl.Map,
  items: Array<{ branch: Branch; coords: Coordinates }>
) {
  if (items.length === 0) return;
  if (items.length === 1) {
    map.flyTo({
      center: [items[0].coords.lng, items[0].coords.lat],
      zoom: 12,
      essential: true,
    });
    return;
  }

  const bounds = new mapboxgl.LngLatBounds();
  for (const item of items) {
    bounds.extend([item.coords.lng, item.coords.lat]);
  }
  map.fitBounds(bounds, { padding: 56, maxZoom: 12, duration: 700 });
}

export default function MapboxBranchMap(props: MapboxBranchMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const token = getMapboxAccessToken();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !token) return;

    mapboxgl.accessToken = token;
    const markersMap = markersRef.current;
    markersMap.clear();

    const initialCenter: [number, number] =
      props.mode === "single"
        ? [props.coords.lng, props.coords.lat]
        : props.branches.length > 0
        ? [props.branches[0].coords.lng, props.branches[0].coords.lat]
        : [78.4983, 17.4399];

    const map = new mapboxgl.Map({
      container: el,
      style: "mapbox://styles/mapbox/streets-v12",
      center: initialCenter,
      zoom: props.mode === "single" ? (props.zoom ?? 14) : 4,
      attributionControl: false,
    });

    map.addControl(
      new mapboxgl.NavigationControl({ showCompass: false }),
      "top-left"
    );
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-left");

    const addBranchMarker = (branch: Branch, coords: Coordinates) => {
      const color = branch.is_international ? "#0891b2" : "#f59e0b";
      const popup = new mapboxgl.Popup({ offset: 24, maxWidth: "250px" }).setDOMContent(
        buildBranchPopupNode(branch)
      );
      const marker = new mapboxgl.Marker({ color })
        .setLngLat([coords.lng, coords.lat])
        .setPopup(popup)
        .addTo(map);
      markersMap.set(branch.id, marker);
      return marker;
    };

    if (props.mode === "single") {
      addBranchMarker(props.branch, props.coords);
    } else {
      for (const item of props.branches) {
        addBranchMarker(item.branch, item.coords);
      }
      if (props.branches.length > 0) {
        map.once("load", () => {
          fitNetworkBounds(map, props.branches);
        });
      }
    }

    mapRef.current = map;

    return () => {
      for (const marker of markersMap.values()) {
        marker.remove();
      }
      markersMap.clear();
      map.remove();
      mapRef.current = null;
    };
  }, [
    token,
    props.mode,
    props.mode === "single" ? props.branch.id : props.branches.map((b) => b.branch.id).join(","),
    props.mode === "single" ? props.coords.lat : null,
    props.mode === "single" ? props.coords.lng : null,
    props.mode === "single" ? props.zoom : null,
  ]);

  const handleFocusAll = () => {
    if (props.mode !== "network" || !mapRef.current) return;
    setSelectedBranchId(null);
    fitNetworkBounds(mapRef.current, props.branches);
  };

  const handleFocusBranch = (branch: Branch, coords: Coordinates) => {
    const map = mapRef.current;
    if (!map) return;
    setSelectedBranchId(branch.id);

    for (const [id, marker] of markersRef.current.entries()) {
      const popup = marker.getPopup();
      if (id === branch.id && popup && !popup.isOpen()) {
        marker.togglePopup();
      } else if (id !== branch.id && popup && popup.isOpen()) {
        marker.togglePopup();
      }
    }

    map.flyTo({
      center: [coords.lng, coords.lat],
      zoom: 13.5,
      essential: true,
    });
  };

  if (!token) {
    return (
      <div
        className={`w-full h-full flex items-center justify-center bg-slate-900 text-slate-300 text-xs p-4 ${
          props.className || ""
        }`}
      >
        Mapbox access token not configured.
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full flex flex-col ${props.className || ""}`}>
      {props.mode === "network" && props.branches.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-3 py-2.5 bg-white/95 border-b border-slate-200/80 z-10">
          <button
            type="button"
            onClick={handleFocusAll}
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
              selectedBranchId === null
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            All Offices ({props.branches.length})
          </button>
          {props.branches.map(({ branch, coords }) => (
            <button
              key={branch.id}
              type="button"
              onClick={() => handleFocusBranch(branch, coords)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                selectedBranchId === branch.id
                  ? branch.is_international
                    ? "bg-cyan-600 text-white"
                    : "bg-amber-500 text-slate-950"
                  : "bg-slate-100 text-slate-700 hover:bg-amber-50"
              }`}
            >
              {branch.city.split("(")[0].trim()}
            </button>
          ))}
        </div>
      )}

      <div ref={containerRef} className="w-full flex-1 min-h-0" />
    </div>
  );
}
