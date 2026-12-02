# Assets

Drop real assets here and the game uses them; if a file is missing it falls back to a procedural
placeholder, so nothing here is required. Vite serves this folder at the site root
(`assets/models/taxi.glb` is fetched as `/models/taxi.glb`).

Only use assets you have the rights to. No Rockstar assets, real brand logos or real people's likenesses.

## Models (`models/`)

glTF binary (`.glb`), Draco and KTX2 compression supported. File names the game looks for:

| File           | Replaces                  | Notes                                                        |
| -------------- | ------------------------- | ------------------------------------------------------------ |
| `taxi.glb`     | yellow taxi body          | origin at the chassis centre, **+z = front**, +y up, metres  |
| `bus.glb`      | city bus body             | same convention                                              |
| `auto.glb`     | auto-rickshaw body        | same convention                                              |
| `rickshaw.glb` | rickshaw body             | same convention                                              |

Only the **body** comes from the file; wheels stay procedural so suspension and steering keep working.
Match the size of the placeholder (taxi ~1.7 x 1.5 x 4.3 m) and put the road surface at the height
`wheelY - suspension.rest - wheelRadius` below the origin (taxi: -0.73 m), see
`apps/web/src/vehicles/vehicleSpecs.ts`. After adding a file, reload; the status panel shows
"<name> model: GLB" when it was picked up.

Draco decoders live in `draco/` and the KTX2/Basis transcoder in `basis/` (copied from three.js,
MIT / Apache-2.0 licences) so compressed models work out of the box.

## Audio (`audio/`)

Procedural Web Audio sounds are used unless an OGG with a matching name exists:

| File             | Replaces                      |
| ---------------- | ----------------------------- |
| `horn.ogg`       | car horn (one-shot)           |
| `tram-bell.ogg`  | tram bell (one-shot)          |
| `rain.ogg`       | rain loop                     |
| `crowd.ogg`      | crowd murmur (loop)           |

(Dhak drums, engine, sirens and crickets are always synthesised.) To add a new sound, extend
`SampleName` and the `tryLoad` list in `apps/web/src/audio/audioEngine.ts`.

## Textures (`textures/`)

Reserved for KTX2 / PNG textures. Roads, ground, signboards and puddles are currently drawn
procedurally in `apps/web/src/world/materials.ts` and `landmarks/signs.ts`.
