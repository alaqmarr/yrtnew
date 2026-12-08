/**
 * Utilities for resolving Mapbox Static/Interactive maps and turn-by-turn Directions links for branch offices
 */

export function getMapboxAccessToken(overrideToken?: string): string {
  return (overrideToken ?? process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "").trim();
}

export function getMapboxStaticMapUrl(
  coords: { lat: number; lng: number },
  options?: {
    zoom?: number;
    width?: number;
    height?: number;
    pinColor?: string;
    style?: string;
    token?: string;
  }
): string | null {
  const token = getMapboxAccessToken(options?.token);
  if (!token) return null;

  const style = options?.style || "streets-v12";
  const zoom = options?.zoom ?? 14;
  const width = options?.width ?? 640;
  const height = options?.height ?? 360;
  const pinColor = (options?.pinColor || "f59e0b").replace(/^#/, "");
  const lng = coords.lng.toFixed(5);
  const lat = coords.lat.toFixed(5);

  return `https://api.mapbox.com/styles/v1/mapbox/${style}/static/pin-l+${pinColor}(${lng},${lat})/${lng},${lat},${zoom},0/${width}x${height}@2x?access_token=${encodeURIComponent(
    token
  )}`;
}

export function getMapboxMultiPinStaticUrl(
  points: Array<{ lat: number; lng: number; pinColor?: string }>,
  options?: {
    width?: number;
    height?: number;
    style?: string;
    token?: string;
  }
): string | null {
  const token = getMapboxAccessToken(options?.token);
  if (!token || points.length === 0) return null;

  const style = options?.style || "streets-v12";
  const width = options?.width ?? 1100;
  const height = options?.height ?? 420;
  const overlays = points
    .slice(0, 25)
    .map((pt) => {
      const color = (pt.pinColor || "f59e0b").replace(/^#/, "");
      return `pin-s+${color}(${pt.lng.toFixed(5)},${pt.lat.toFixed(5)})`;
    })
    .join(",");

  return `https://api.mapbox.com/styles/v1/mapbox/${style}/static/${overlays}/auto/${width}x${height}@2x?padding=56&access_token=${encodeURIComponent(
    token
  )}`;
}

export function extractEmbedUrl(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (trimmed.startsWith("<iframe")) {
    const match = trimmed.match(/src=["']([^"']+)["']/i);
    return match ? match[1] : null;
  }
  return trimmed;
}

export function getBranchMapEmbedUrl(branch: {
  city: string;
  address: string;
  country?: string | null;
  map_embed_url?: string | null;
}): string {
  const custom = extractEmbedUrl(branch.map_embed_url);
  if (custom && custom.startsWith("http")) {
    return custom;
  }
  const query = `${branch.city}, ${branch.address}${
    branch.country && branch.country !== "India" ? `, ${branch.country}` : ""
  }`;
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
}

export function getBranchDirectionsUrl(branch: {
  city: string;
  address: string;
  country?: string | null;
  google_maps_url?: string | null;
}): string {
  if (branch.google_maps_url && branch.google_maps_url.startsWith("http")) {
    return branch.google_maps_url;
  }
  const query = `${branch.city}, ${branch.address}${
    branch.country && branch.country !== "India" ? `, ${branch.country}` : ""
  }`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
