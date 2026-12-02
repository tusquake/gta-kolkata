import RAPIER from '@dimforge/rapier3d-compat';
import { createStaticWorld, type BoxDef } from './colliders';

let ready: Promise<void> | null = null;
/** Loads the Rapier WASM module once (safe to call repeatedly). */
export function initPhysics(): Promise<void> {
  return (ready ??= RAPIER.init());
}

/** Largest single physics step; bigger frame times are split into several steps. */
const MAX_STEP = 1 / 60;
const MAX_SUBSTEPS = 4;

/** Owns the Rapier world: static map, per-chunk building colliders and stepping. */
export class PhysicsWorld {
  readonly world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  private readonly chunkColliders = new Map<string, RAPIER.Collider[]>();

  constructor() {
    createStaticWorld(this.world);
  }

  /**
   * Advances the simulation by dt seconds in at most MAX_SUBSTEPS slices.
   * `beforeStep` runs ahead of every slice (vehicle controllers need this).
   */
  step(dt: number, beforeStep?: (h: number) => void): void {
    const n = Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(dt / MAX_STEP)));
    const h = Math.min(dt, MAX_STEP * MAX_SUBSTEPS) / n;
    this.world.timestep = h;
    for (let i = 0; i < n; i++) {
      beforeStep?.(h);
      this.world.step();
    }
  }

  /** Adds (or replaces) the static building boxes of a streamed chunk. */
  setChunkBoxes(key: string, boxes: BoxDef[]): void {
    this.removeChunk(key);
    const colliders = boxes.map((b) =>
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z),
      ),
    );
    this.chunkColliders.set(key, colliders);
  }

  removeChunk(key: string): void {
    for (const c of this.chunkColliders.get(key) ?? []) this.world.removeCollider(c, false);
    this.chunkColliders.delete(key);
  }

  /** First hit distance along a ray, or null. Used by the camera to avoid clipping walls. */
  castRay(
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    maxToi: number,
    excludeBody?: RAPIER.RigidBody,
  ): number | null {
    const hit = this.world.castRay(
      new RAPIER.Ray(origin, dir),
      maxToi,
      true,
      undefined,
      undefined,
      undefined,
      excludeBody,
    );
    return hit ? hit.timeOfImpact : null;
  }
}
