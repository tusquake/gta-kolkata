import * as THREE from 'three';
import { mulberry32 } from './random';
import type { RGB } from './timeOfDay';

const RADIUS = 900;
const VERT = `
  uniform float uTime;
  uniform float uCover;
  uniform float uWind;
  attribute float aKeep;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    vUv = uv * 2.0 - 1.0;
    vec3 base = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    float size = length(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]));
    // Drift with the wind and wrap around the ring so clouds loop forever.
    vec2 p = base.xz + vec2(uWind * uTime, uWind * 0.3 * uTime);
    p = mod(p + ${RADIUS.toFixed(1)}, ${(RADIUS * 2).toFixed(1)}) - ${RADIUS.toFixed(1)};
    float edge = 1.0 - smoothstep(${(RADIUS * 0.8).toFixed(1)}, ${RADIUS.toFixed(1)}, length(p));
    float keep = smoothstep(aKeep - 0.08, aKeep, uCover);
    vFade = edge * keep;
    vec4 mv = modelViewMatrix * vec4(p.x, base.y, p.y, 1.0);
    mv.xy += position.xy * size * keep;
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = `
  uniform vec3 uLit;
  uniform vec3 uShade;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;
    float a = smoothstep(1.0, 0.15, r) * vFade * uOpacity;
    // Lit top, shaded belly.
    vec3 c = mix(uShade, uLit, smoothstep(-0.7, 0.8, vUv.y));
    gl_FragColor = vec4(c, a);
  }`;

/**
 * Drifting cloud layer: a few hundred soft billboards (one InstancedMesh, one draw call) in
 * clusters around the camera. `cover` (0..1) reveals more puffs; colours follow the season.
 */
export class CloudLayer {
  readonly mesh: THREE.InstancedMesh;
  private readonly mat: THREE.ShaderMaterial;
  readonly count: number;

  constructor(puffs = 220) {
    const rng = mulberry32(8675309);
    const geo = new THREE.PlaneGeometry(2, 2);
    const keep = new Float32Array(puffs);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uCover: { value: 0.5 },
        uWind: { value: 4 },
        uLit: { value: new THREE.Color(1, 1, 1) },
        uShade: { value: new THREE.Color(0.7, 0.75, 0.85) },
        uOpacity: { value: 0.9 },
      },
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, puffs);
    this.count = puffs;
    const m = new THREE.Matrix4();
    let i = 0;
    while (i < puffs) {
      // A cluster: a flat-bottomed heap of puffs sharing one "keep" threshold band.
      const a = rng() * Math.PI * 2;
      const dist = 280 + Math.sqrt(rng()) * 600;
      const cx = Math.cos(a) * dist;
      const cz = Math.sin(a) * dist;
      const cy = 170 + rng() * 120;
      const base = rng();
      const n = 4 + Math.floor(rng() * 6);
      for (let k = 0; k < n && i < puffs; k++, i++) {
        const s = 70 + rng() * 110;
        m.makeScale(s, s, s).setPosition(
          cx + (rng() - 0.5) * 220,
          cy + (rng() - 0.35) * 40,
          cz + (rng() - 0.5) * 220,
        );
        this.mesh.setMatrixAt(i, m);
        keep[i] = Math.min(1, base * 0.85 + rng() * 0.15);
      }
    }
    geo.setAttribute('aKeep', new THREE.InstancedBufferAttribute(keep, 1));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    this.mesh.name = 'clouds';
  }

  /** Per-frame update: follows the focus, scrolls with wind, and sets cover and colours. */
  update(
    time: number,
    focus: THREE.Vector3,
    cover: number,
    lit: RGB,
    shade: RGB,
    wind = 4,
    opacity = 0.9,
  ): void {
    this.mesh.position.set(focus.x, 0, focus.z);
    const u = this.mat.uniforms;
    u.uTime!.value = time;
    u.uCover!.value = cover;
    u.uWind!.value = wind;
    u.uOpacity!.value = opacity;
    (u.uLit!.value as THREE.Color).setRGB(lit[0], lit[1], lit[2]);
    (u.uShade!.value as THREE.Color).setRGB(shade[0], shade[1], shade[2]);
    this.mesh.visible = cover > 0.01;
  }

  setCount(n: number): void {
    this.mesh.count = Math.max(0, Math.min(this.count, n));
  }
}
