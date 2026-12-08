import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

test("validateFieldLengths accepts valid lengths and rejects oversized strings", async () => {
  const { validateFieldLengths } = await import("../src/shared/utils/validate-input.ts");

  assert.equal(
    validateFieldLengths(
      { name: "Aditi Sharma", message: "Family trip in May", count: 4 },
      { name: 120, message: 4000 }
    ),
    null
  );

  // Boundary exact length
  assert.equal(
    validateFieldLengths({ name: "a".repeat(120) }, { name: 120 }),
    null
  );

  // Over limit by 1
  const err = validateFieldLengths({ name: "a".repeat(121) }, { name: 120 });
  assert.match(String(err), /exceeds maximum allowed length of 120/);
});

test("deploy/redis.conf enforces 100 MB allkeys-lru server memory cap on port 13535", () => {
  const confPath = path.join(root, "deploy", "redis.conf");
  assert.ok(fs.existsSync(confPath), "deploy/redis.conf must exist");
  const conf = fs.readFileSync(confPath, "utf8");
  assert.match(conf, /^\s*port\s+13535\b/m);
  assert.match(conf, /^\s*maxmemory\s+100mb\b/m);
  assert.match(conf, /^\s*maxmemory-policy\s+allkeys-lru\b/m);
  assert.match(conf, /^\s*appendonly\s+no\b/m);
});

test("HLS hero video master playlist and 720p TS chunks exist", () => {
  const masterPath = path.join(root, "public", "videos", "hero", "master.m3u8");
  const indexPath = path.join(root, "public", "videos", "hero", "720p", "index.m3u8");
  const posterPath = path.join(root, "public", "videos", "hero", "poster.webp");

  assert.ok(fs.existsSync(masterPath), "master.m3u8 must exist");
  assert.ok(fs.existsSync(indexPath), "720p/index.m3u8 must exist");
  assert.ok(fs.existsSync(posterPath), "poster.webp must exist");

  const master = fs.readFileSync(masterPath, "utf8");
  assert.match(master, /^#EXTM3U/m);
  assert.match(master, /720p\/index\.m3u8/);

  const playlist = fs.readFileSync(indexPath, "utf8");
  assert.match(playlist, /^#EXTM3U/m);

  const segments = playlist
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && l.endsWith(".ts"));

  assert.ok(segments.length >= 1, "Playlist should list at least one .ts segment");
  for (const seg of segments) {
    const segFile = path.join(root, "public", "videos", "hero", "720p", seg);
    assert.ok(fs.existsSync(segFile), `Missing HLS segment ${seg}`);
    assert.ok(fs.statSync(segFile).size > 0, `Empty HLS segment ${seg}`);
  }
});

test("update.sh uses LF endings and wires one-time Redis 13535 + PM2 lifecycle", () => {
  const scriptPath = path.join(root, "update.sh");
  assert.ok(fs.existsSync(scriptPath), "update.sh must exist at repository root");
  const raw = fs.readFileSync(scriptPath, "utf8");
  assert.ok(!raw.includes("\r\n"), "update.sh must use strict LF line endings");
  assert.match(raw, /^#!\/usr\/bin\/env bash/m);
  assert.match(raw, /deploy\/redis\.conf/);
  assert.match(raw, /deploy\/ecosystem\.config\.cjs/);
  assert.match(raw, /13535/);
  assert.match(raw, /\.data\/\.yrt_setup_v2_completed/);
});

test("display-dedupe strips duplicate region/country tags, typos, ALL-CAPS, and redundant subtitles", async () => {
  const { dedupeLabels, formatLocationSubtitle, getTourCardDescription } = await import(
    "../src/shared/lib/display-dedupe.ts"
  );

  // Singapore repeating "Asia" across country/region/top_attractions yields empty attractions
  assert.deepEqual(
    dedupeLabels(["Asia"], ["Singapore", "Asia", "Asia", "International"], 3),
    []
  );

  // Fixes known typos, ALL-CAPS, junk tags, and comma-separated duplicates
  assert.deepEqual(
    dedupeLabels(
      ["Cultrual, Beach", "TROPICAL", "Regional", "beach", "India"],
      ["Kerala", "India"],
      5
    ),
    ["Cultural", "Beach", "Tropical"]
  );

  // Location subtitle never repeats "Singapore • Singapore" or "Asia • Asia"
  assert.equal(formatLocationSubtitle("Singapore", "Asia", "Singapore"), "Asia");
  assert.equal(formatLocationSubtitle("Asia", "Asia", "Singapore"), "Asia");
  assert.equal(
    formatLocationSubtitle("Singapore", "Singapore", "Singapore"),
    ""
  );
  assert.equal(
    formatLocationSubtitle("India", "North India", "Himachal Pradesh"),
    "India • North India"
  );

  // TourCard falls back to overview when subtitle repeats destination + highlights
  const overview = "Explore Marina Bay, Sentosa Island, and Singapore River.";
  assert.equal(
    getTourCardDescription({
      title: "Vibrant Singapore Sojourn",
      subtitle: "Singapore • Urban Discovery, Gastronomic Adventure, Family Fun",
      overview,
      destination_name: "Singapore",
      highlights: ["Urban Discovery", "Gastronomic Adventure"],
    }),
    overview
  );

  // Retains genuine custom subtitle when it does not repeat highlights/title
  assert.equal(
    getTourCardDescription({
      title: "Alpine Luxury",
      subtitle: "Private Glacier Express scenic rail journey",
      overview,
      destination_name: "Switzerland",
      highlights: ["Scenic Rail", "Zurich"],
    }),
    "Private Glacier Express scenic rail journey"
  );
});

test("Mapbox URL helpers build static single/multi-pin URLs and fail safe without token", async () => {
  const { getMapboxStaticMapUrl, getMapboxMultiPinStaticUrl } = await import(
    "../src/modules/branches/utils/map-url.ts"
  );

  const single = getMapboxStaticMapUrl(
    { lat: 17.4399, lng: 78.4983 },
    { token: "pk.test_token" }
  );
  assert.match(String(single), /^https:\/\/api\.mapbox\.com\/styles\/v1\/mapbox\/streets-v12\/static\//);
  assert.match(String(single), /pin-l\+f59e0b\(78\.49830,17\.43990\)\/78\.49830,17\.43990,14,0\/640x360@2x/);
  assert.match(String(single), /access_token=pk\.test_token/);

  const multi = getMapboxMultiPinStaticUrl(
    [
      { lat: 17.4399, lng: 78.4983, pinColor: "#f59e0b" },
      { lat: 25.2048, lng: 55.2708, pinColor: "0891b2" },
    ],
    { token: "pk.test_token" }
  );
  assert.match(String(multi), /pin-s\+f59e0b\(78\.49830,17\.43990\),pin-s\+0891b2\(55\.27080,25\.20480\)\/auto\/1100x420@2x\?padding=56/);

  assert.equal(getMapboxStaticMapUrl({ lat: 17.4399, lng: 78.4983 }, { token: "" }), null);
  assert.equal(getMapboxMultiPinStaticUrl([], { token: "pk.test_token" }), null);
});

test("deploy/ecosystem.config.cjs resolves cwd to repo root and starts Next.js on port 3679", async () => {
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const eco = require("../deploy/ecosystem.config.cjs");

  assert.ok(Array.isArray(eco.apps) && eco.apps.length === 1);
  const app = eco.apps[0];
  assert.equal(app.name, "yrt");
  assert.equal(path.resolve(app.cwd), path.resolve(root));
  assert.equal(app.script, "node_modules/next/dist/bin/next");
  assert.match(String(app.args), /start\b.*-p\s+3679/);
  assert.equal(app.env.REDIS_URL, "redis://127.0.0.1:13535");
  assert.ok(
    fs.existsSync(path.join(root, app.script)),
    `Expected Next binary at ${app.script}`
  );
});
