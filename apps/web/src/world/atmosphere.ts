import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import type { RGB, SkyState } from './timeOfDay';

const SHADOW_EXTENT = 90; // half-width of the sun shadow frustum
const SHADOW_MAP = 2048;
const SKY_SCALE = 1500;
/** Re-bake the sky reflection when the hour has moved this far (PMREM is not free). */
const ENV_REFRESH_HOURS = 0.3;

const setRGB = (c: THREE.Color, rgb: RGB) => c.setRGB(rgb[0], rgb[1], rgb[2]);

function makeSky(): Sky {
  const sky = new Sky();
  sky.scale.setScalar(SKY_SCALE);
  const u = sky.material.uniforms;
  u.mieCoefficient!.value = 0.006;
  u.mieDirectionalG!.value = 0.85;
  return sky;
}

function applySky(sky: Sky, s: SkyState): void {
  const u = sky.material.uniforms;
  u.turbidity!.value = s.turbidity;
  u.rayleigh!.value = s.rayleigh;
  (u.sunPosition!.value as THREE.Vector3).set(...s.sunDir);
}

/**
 * Owns everything that changes with time of day: Preetham sky, stars, sun/moon/hemisphere
 * lights, fog, tone-mapping exposure, and a PMREM sky reflection used by PBR materials
 * (water, steel, paint).
 */
export class Atmosphere {
  readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  private readonly moon = new THREE.DirectionalLight(0x8fa8ff, 0);
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  private readonly sky = makeSky();
  private readonly envSky = makeSky();
  private readonly envScene = new THREE.Scene();
  private readonly stars: THREE.Points;
  private readonly pmrem: THREE.PMREMGenerator;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private envHour = Number.NaN;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly renderer: THREE.WebGLRenderer,
  ) {
    this.scene.fog = new THREE.Fog(0xffffff, 10, 300);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -SHADOW_EXTENT;
    cam.right = cam.top = SHADOW_EXTENT;
    cam.near = 1;
    cam.far = 700;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.6;

    this.scene.add(this.sun, this.sun.target, this.moon, this.moon.target, this.hemi, this.sky);

    // Stars: random points on a distant sphere, faded in at night.
    const pts: number[] = [];
    for (let i = 0; i < 1500; i++) {
      const v = new THREE.Vector3().randomDirection();
      if (v.y < -0.05) continue;
      pts.push(v.x * 700, v.y * 700, v.z * 700);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.stars = new THREE.Points(
      g,
      new THREE.PointsMaterial({
        size: 1.6,
        sizeAttenuation: false,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);

    this.envScene.add(this.envSky);
    this.pmrem = new THREE.PMREMGenerator(renderer);
  }

  /** Quality setting: resize the shadow map (the old one is freed so it is re-allocated). */
  setShadowMapSize(n: number): void {
    this.sun.shadow.mapSize.set(n, n);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
  }

  get fogColor(): THREE.Color {
    return (this.scene.fog as THREE.Fog).color;
  }

  /** Applies a sky state. `focus` is where shadows are centred (camera or player). */
  apply(s: SkyState, focus: THREE.Vector3): void {
    const dir = new THREE.Vector3(...s.sunDir);

    // Snap the shadow focus to shadow-texel steps so shadows don't shimmer as we move.
    const texel = (2 * SHADOW_EXTENT) / SHADOW_MAP;
    const fx = Math.round(focus.x / texel) * texel;
    const fz = Math.round(focus.z / texel) * texel;
    for (const [light, sign] of [
      [this.sun, 1],
      [this.moon, -1],
    ] as const) {
      light.target.position.set(fx, 0, fz);
      light.position.set(fx + dir.x * sign * 300, dir.y * sign * 300, fz + dir.z * sign * 300);
      light.target.updateMatrixWorld();
    }

    setRGB(this.sun.color, s.sunColor);
    this.sun.intensity = s.sunIntensity;
    this.sun.castShadow = s.sunIntensity > 0.05;
    this.moon.intensity = s.moonIntensity;

    setRGB(this.hemi.color, s.hemiSky);
    setRGB(this.hemi.groundColor, s.hemiGround);
    this.hemi.intensity = s.hemiIntensity;

    const fog = this.scene.fog as THREE.Fog;
    setRGB(fog.color, s.fogColor);
    fog.near = s.fogNear;
    fog.far = s.fogFar;
    this.scene.background = fog.color;
    this.renderer.toneMappingExposure = s.exposure;

    applySky(this.sky, s);
    this.sky.position.copy(focus);
    const mat = this.stars.material as THREE.PointsMaterial;
    mat.opacity = s.starAlpha;
    this.stars.visible = s.starAlpha > 0.01;
    this.stars.position.copy(focus);

    this.refreshEnvironment(s);
  }

  private refreshEnvironment(s: SkyState): void {
    const moved = Math.abs(s.hour - this.envHour);
    if (!Number.isNaN(moved) && Math.min(moved, 24 - moved) < ENV_REFRESH_HOURS) return;
    this.envHour = s.hour;
    applySky(this.envSky, s);
    this.envTarget?.dispose();
    this.envTarget = this.pmrem.fromScene(this.envScene, 0, 0.1, 2000);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = Math.min(0.7, Math.max(0.12, 0.3 + s.elevation));
  }
}
