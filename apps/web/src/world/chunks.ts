import * as THREE from 'three';
import { createBuildings } from './buildings';
import { CHUNK_SIZE, MAX_CHUNK, chunkCenter, chunkCoord, chunkKey } from './constants';
import type { BoxDef } from '../physics/colliders';
import type { WorldMaterials } from './materials';
import { segmentsNear, type MeshBuf, type RoadGeometry } from './roadGeometry';

/** Chunks within LOAD_RADIUS of the camera are built; beyond UNLOAD_RADIUS they are freed. */
const DEFAULT_RADIUS = 3;
/** Max chunks built per frame, so streaming never causes a long hitch. */
const BUILDS_PER_FRAME = 2;

const groundGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE).rotateX(-Math.PI / 2);

/** Lets the physics world follow chunk streaming. */
export interface ChunkHooks {
  onBuilt(key: string, boxes: BoxDef[]): void;
  onUnloaded(key: string): void;
}

interface Chunk {
  group: THREE.Group;
  /** Geometries owned by this chunk (shared ones are never disposed here). */
  owned: THREE.BufferGeometry[];
  cx: number;
  cz: number;
  /** The buildings mesh group and its geometries (swapped when the detail level changes). */
  buildings: THREE.Group | null;
  buildingGeos: THREE.BufferGeometry[];
  lod: 'full' | 'lite';
}

/** Chunks farther than this (Chebyshev, in chunks) from the player get the lite building variant. */
export const DEFAULT_LOD_RADIUS = 2;

function ribbon(buf: MeshBuf, material: THREE.Material, owned: THREE.BufferGeometry[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  g.setIndex(buf.idx);
  g.computeVertexNormals();
  owned.push(g);
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** Streams ground, roads and buildings in and out around the camera. */
export class ChunkManager {
  private readonly chunks = new Map<string, Chunk>();
  readonly root = new THREE.Group();
  private loadRadius = DEFAULT_RADIUS;
  private lodRadius = DEFAULT_LOD_RADIUS;
  private centre: [number, number] = [0, 0];

  constructor(
    private readonly roads: RoadGeometry,
    private readonly mats: WorldMaterials,
    private readonly hooks?: ChunkHooks,
  ) {
    this.root.name = 'chunks';
  }

  /** Builds every chunk within `radius` of a point immediately (the rest streams in later). */
  preload(x: number, z: number, radius = 1): void {
    const keep = this.loadRadius;
    this.loadRadius = radius;
    this.update(x, z, 10_000);
    this.loadRadius = keep;
  }

  setRadius(r: number): void {
    this.loadRadius = r;
  }

  /** Quality setting: chunks beyond this many chunks from the player build the lite variant. */
  setLodRadius(r: number): void {
    this.lodRadius = r;
  }

  /** Detail level a chunk at (cx, cz) should have right now. */
  detailFor(cx: number, cz: number): 'full' | 'lite' {
    const d = Math.max(Math.abs(cx - this.centre[0]), Math.abs(cz - this.centre[1]));
    return d > this.lodRadius ? 'lite' : 'full';
  }

  get loadedCount(): number {
    return this.chunks.size;
  }

  /** Call every frame with the camera (or player) position. */
  update(x: number, z: number, budget = BUILDS_PER_FRAME): void {
    const ccx = chunkCoord(x);
    const ccz = chunkCoord(z);
    this.centre = [ccx, ccz];

    for (const [key, chunk] of this.chunks) {
      const [cx, cz] = key.split(',').map(Number) as [number, number];
      if (Math.max(Math.abs(cx - ccx), Math.abs(cz - ccz)) > this.loadRadius + 1) {
        this.root.remove(chunk.group);
        chunk.owned.forEach((g) => g.dispose());
        chunk.buildingGeos.forEach((g) => g.dispose());
        this.chunks.delete(key);
        this.hooks?.onUnloaded(key);
      }
    }

    // Nearest missing chunks first.
    const wanted: [number, number, number][] = [];
    for (let dx = -this.loadRadius; dx <= this.loadRadius; dx++) {
      for (let dz = -this.loadRadius; dz <= this.loadRadius; dz++) {
        const cx = ccx + dx;
        const cz = ccz + dz;
        if (Math.abs(cx) > MAX_CHUNK || Math.abs(cz) > MAX_CHUNK) continue;
        if (!this.chunks.has(chunkKey(cx, cz))) wanted.push([cx, cz, dx * dx + dz * dz]);
      }
    }
    wanted.sort((a, b) => a[2] - b[2]);
    const todo = wanted.slice(0, budget);
    for (const [cx, cz] of todo) this.build(cx, cz);

    // Re-detail chunks whose distance class changed (hysteresis of one chunk when downgrading).
    let left = budget - todo.length;
    for (const chunk of this.chunks.values()) {
      if (left <= 0) break;
      const d = Math.max(Math.abs(chunk.cx - ccx), Math.abs(chunk.cz - ccz));
      const want = d > this.lodRadius + 1 ? 'lite' : d <= this.lodRadius ? 'full' : chunk.lod;
      if (want === chunk.lod) continue;
      this.setBuildings(chunk, want);
      left--;
    }
  }

  /** (Re)builds the buildings mesh of a chunk at the given detail level. */
  private setBuildings(chunk: Chunk, detail: 'full' | 'lite'): BoxDef[] | null {
    if (chunk.buildings) {
      chunk.group.remove(chunk.buildings);
      chunk.buildingGeos.forEach((g) => g.dispose());
      chunk.buildings = null;
      chunk.buildingGeos = [];
    }
    const b = createBuildings(
      chunk.cx,
      chunk.cz,
      segmentsNear(this.roads, chunk.cx, chunk.cz),
      this.mats.facade,
      this.mats.shop,
      { detail, deco: this.mats.deco, poster: this.mats.poster },
    );
    chunk.lod = detail;
    if (!b) return null;
    chunk.group.add(b.mesh);
    chunk.buildings = b.mesh;
    chunk.buildingGeos = b.geometries;
    return b.boxes;
  }

  private build(cx: number, cz: number): void {
    const group = new THREE.Group();
    const owned: THREE.BufferGeometry[] = [];

    if (cx !== 0) {
      // The river column has no ground; the river module draws bed, water and quays.
      const ground = new THREE.Mesh(groundGeo, this.mats.ground);
      ground.position.set(chunkCenter(cx), 0, chunkCenter(cz));
      ground.receiveShadow = true;
      group.add(ground);
    }

    const roads = this.roads.chunks.get(chunkKey(cx, cz));
    if (roads) {
      if (roads.marked.idx.length) group.add(ribbon(roads.marked, this.mats.roadMarked, owned));
      if (roads.plain.idx.length) group.add(ribbon(roads.plain, this.mats.roadPlain, owned));
      if (roads.cobble.idx.length) group.add(ribbon(roads.cobble, this.mats.roadCobble, owned));
      if (roads.tram.idx.length) group.add(ribbon(roads.tram, this.mats.roadTram, owned));
      if (roads.pave.idx.length) group.add(ribbon(roads.pave, this.mats.pavement, owned));
    }

    const chunk: Chunk = {
      group,
      owned,
      cx,
      cz,
      buildings: null,
      buildingGeos: [],
      lod: 'full',
    };
    const boxes = this.setBuildings(chunk, this.detailFor(cx, cz));
    if (boxes) this.hooks?.onBuilt(chunkKey(cx, cz), boxes);

    this.root.add(group);
    this.chunks.set(chunkKey(cx, cz), chunk);
  }
}
