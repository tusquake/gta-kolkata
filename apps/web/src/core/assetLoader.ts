import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

export interface LoadedModel {
  object: THREE.Object3D;
  /** true when a real /models/<name>.glb was used, false for the procedural fallback. */
  fromFile: boolean;
  /** Why the fallback was used (only set when fromFile is false and something went wrong). */
  reason?: string;
}

export interface AssetLoaderOptions {
  /** Needed for KTX2 texture support detection; optional (e.g. in tests). */
  renderer?: THREE.WebGLRenderer;
  baseUrl?: string;
  /** Injectable for tests. */
  fetchFn?: typeof fetch;
}

/** True when the buffer starts with the glTF binary magic ("glTF"). */
export function isGlb(buf: ArrayBuffer): boolean {
  return buf.byteLength >= 12 && new DataView(buf).getUint32(0, true) === 0x46546c67;
}

/**
 * Loads glTF/GLB models from /models (the repo's assets/models folder). Draco and KTX2 compressed
 * files work with the decoders in assets/draco and assets/basis. Any failure (file missing, the
 * dev server answering with index.html, a corrupt file, offline) falls back to a procedural
 * placeholder so the game always runs; `reason` says why.
 */
export class AssetLoader {
  private readonly gltf = new GLTFLoader();
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;

  /** Accepts the renderer directly (older call sites) or an options object. */
  constructor(rendererOrOptions?: THREE.WebGLRenderer | AssetLoaderOptions) {
    const isRenderer =
      !!rendererOrOptions &&
      typeof (rendererOrOptions as THREE.WebGLRenderer).setSize === 'function';
    const opts: AssetLoaderOptions = isRenderer
      ? { renderer: rendererOrOptions as THREE.WebGLRenderer }
      : ((rendererOrOptions as AssetLoaderOptions | undefined) ?? {});
    this.baseUrl = opts.baseUrl ?? '/models';
    this.fetchFn = opts.fetchFn ?? ((...a) => fetch(...a));
    this.gltf.setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/'));
    if (opts.renderer) {
      this.gltf.setKTX2Loader(
        new KTX2Loader().setTranscoderPath('/basis/').detectSupport(opts.renderer),
      );
    }
  }

  /** Parses GLB bytes into a scene graph with shadows enabled on every mesh. */
  async parse(buf: ArrayBuffer): Promise<THREE.Object3D> {
    const gltf = await this.gltf.parseAsync(buf, '');
    gltf.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return gltf.scene;
  }

  async loadModel(name: string, fallback: () => THREE.Object3D): Promise<LoadedModel> {
    const url = `${this.baseUrl}/${name}.glb`;
    const fail = (reason: string): LoadedModel => ({ object: fallback(), fromFile: false, reason });
    try {
      const res = await this.fetchFn(url);
      if (!res.ok) return fail(`HTTP ${res.status}`);
      // Vite's dev server answers unknown URLs with index.html (HTTP 200): don't parse that.
      if ((res.headers.get('content-type') ?? '').includes('text/html')) {
        return fail('server returned HTML (no such model)');
      }
      const buf = await res.arrayBuffer();
      if (!isGlb(buf)) return fail('not a GLB file');
      return { object: await this.parse(buf), fromFile: true };
    } catch (err) {
      return fail(err instanceof Error ? err.message : 'unknown error');
    }
  }
}
