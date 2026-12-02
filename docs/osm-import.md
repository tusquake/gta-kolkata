# Importing OpenStreetMap roads (optional)

The game ships with a hand-made road network (`apps/web/src/world/roadData.ts`). To replace it
with real Kolkata streets:

```bash
# Option A: download from the public Overpass API (needs network, be polite: one-off use)
node scripts/osm-import.mjs --fetch

# Option B: use an Overpass response you saved earlier (query must end with `out geom;`)
node scripts/osm-import.mjs --in my-overpass.json
```

Output goes to `apps/web/src/world/data/osm-roads.json`. The client uses it automatically
(Vite picks the file up via `import.meta.glob`); delete it to restore the hand-made roads.

- Projection: Howrah Bridge is the origin, +x east, +z south. `--scale` (default 0.17) shrinks
  real distances to match the compact 1/6 scaled landmarks.
- Highway tags map to road kinds: motorway/trunk/primary → `avenue`, secondary/tertiary →
  `street`, residential/service/etc. → `lane`.
- Roads fully outside the 880x880 map are dropped.
- OSM roads are flat. The hand-made Howrah Bridge deck and ramps are not included, so expect to
  add a bridge road (see `howrah-bridge-rd` in `roadData.ts`) if you use the import.

Data © OpenStreetMap contributors (ODbL). Keep attribution if you ship imported data.
