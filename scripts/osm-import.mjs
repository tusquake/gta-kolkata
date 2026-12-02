#!/usr/bin/env node
/**
 * Optional: convert OpenStreetMap roads into the project's road format (RoadDef[]).
 *
 *   node scripts/osm-import.mjs --in overpass.json            # from a saved Overpass response
 *   node scripts/osm-import.mjs --fetch                       # download from Overpass (network)
 *
 * Options: --out <file>  (default apps/web/src/world/data/osm-roads.json)
 *          --scale <n>   world units per metre (default 0.17, matching the 1/6 scaled landmarks)
 *          --bbox s,w,n,e (with --fetch; default: central Kolkata around Howrah Bridge)
 *
 * The web app picks the output file up automatically and uses it instead of the hand-made
 * road network. Delete the file to go back. Note: the hand-made Howrah Bridge ramps are not
 * part of OSM output; see docs/osm-import.md.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? true) : fallback;
};

const ORIGIN = { lat: 22.5851, lon: 88.3468 }; // Howrah Bridge = world origin
const SCALE = Number(opt('scale', 0.17));
const LIMIT = 440; // world half-extent (MAX_CHUNK * CHUNK_SIZE + 40)
const OUT = opt('out', 'apps/web/src/world/data/osm-roads.json');

const KIND = {
  motorway: 'avenue', trunk: 'avenue', primary: 'avenue',
  secondary: 'street', tertiary: 'street',
  residential: 'lane', unclassified: 'lane', service: 'lane', living_street: 'lane',
};
const WIDTH = { avenue: 14, bridge: 12, street: 9, lane: 6 };

/** Equirectangular projection around ORIGIN; x east, z south (matches the game's axes). */
export function project(lat, lon) {
  const mPerDegLat = 111320;
  const mPerDegLon = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);
  return [
    +((lon - ORIGIN.lon) * mPerDegLon * SCALE).toFixed(2),
    0,
    +(-(lat - ORIGIN.lat) * mPerDegLat * SCALE).toFixed(2),
  ];
}

export function convert(overpass) {
  const roads = [];
  for (const el of overpass.elements ?? []) {
    if (el.type !== 'way' || !el.geometry || !el.tags?.highway) continue;
    const kind = KIND[el.tags.highway];
    if (!kind) continue;
    const points = el.geometry.map((g) => project(g.lat, g.lon));
    if (points.every(([x, , z]) => Math.abs(x) > LIMIT || Math.abs(z) > LIMIT)) continue;
    roads.push({
      id: `osm-${el.id}`,
      name: el.tags.name ?? el.tags['name:en'] ?? 'Road',
      kind,
      width: WIDTH[kind],
      points,
    });
  }
  return roads;
}

async function main() {
  let data;
  if (opt('fetch', false)) {
    const [s, w, n, e] = String(opt('bbox', '22.55,88.32,22.62,88.39')).split(',');
    const query = `[out:json][timeout:60];way["highway"](${s},${w},${n},${e});out geom;`;
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: new URLSearchParams({ data: query }),
    });
    if (!res.ok) throw new Error(`Overpass responded ${res.status}`);
    data = await res.json();
  } else if (opt('in', false)) {
    data = JSON.parse(readFileSync(String(opt('in')), 'utf8'));
  } else {
    console.error('Usage: osm-import.mjs --in <overpass.json> | --fetch  [--out f] [--scale n]');
    process.exit(1);
  }
  const roads = convert(data);
  mkdirSync(dirname(String(OUT)), { recursive: true });
  writeFileSync(String(OUT), JSON.stringify(roads));
  console.log(`Wrote ${roads.length} roads to ${OUT}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
