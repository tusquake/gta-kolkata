import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { activeGrade } from '../world/seasons';
import { QUALITY, type Quality } from './quality';

/**
 * Kolkata colour grade, applied after tone mapping: warm cast, amber shadows, soft vignette and
 * fine film grain. Parameterised per season (see world/seasons.ts `GradeParams`).
 */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uTint: { value: new THREE.Vector3(1.05, 1.0, 0.92) },
    uSat: { value: 1.1 },
    uContrast: { value: 1 },
    uShadow: { value: new THREE.Vector3(1.08, 0.97, 0.86) },
    uHaze: { value: 0 },
    uHazeColor: { value: new THREE.Vector3(0.9, 0.78, 0.6) },
    uVignette: { value: 0.6 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    uniform vec3 uTint; uniform float uSat; uniform float uContrast; uniform vec3 uShadow;
    uniform float uHaze; uniform vec3 uHazeColor; uniform float uVignette;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, uSat);                       // saturation
      col = (col - 0.5) * uContrast + 0.5;                 // contrast around mid grey
      col = pow(max(col, 0.0), vec3(0.97));                // gentle lift
      col *= uTint;                                        // seasonal cast
      col = mix(col, col * uShadow, smoothstep(0.5, 0.0, l) * 0.45); // tinted shadows
      col = mix(col, uHazeColor * (0.55 + 0.6 * l), uHaze); // dust / mist veil
      col -= max(col - 0.68, 0.0) * 0.5;                   // roll off glaring highlights
      col *= vec3(1.0, 0.985, 0.95);                       // warm the whites a touch
      vec2 q = vUv - 0.5;
      col *= mix(1.0, 1.0 - dot(q, q) * 0.95, uVignette);  // vignette
      float n = fract(sin(dot(vUv * vec2(1920.0, 1080.0) + uTime, vec2(12.9898, 78.233))) * 43758.5453);
      col += (n - 0.5) * 0.028;                            // grain
      gl_FragColor = vec4(col, c.a);
    }`,
};

/**
 * Post-processing chain: scene -> (SSAO) -> bloom -> tone-map/output -> colour grade.
 * Low quality skips the composer entirely and renders straight to the canvas.
 */
export class PostFx {
  private readonly composer: EffectComposer;
  private readonly gtao: GTAOPass;
  private readonly bloom: UnrealBloomPass;
  private readonly grade: ShaderPass;
  private quality: Quality = 'medium';

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
  ) {
    const size = renderer.getSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(renderer, target);
    this.composer.addPass(new RenderPass(scene, camera));
    this.gtao = new GTAOPass(scene, camera, size.x, size.y);
    this.gtao.output = GTAOPass.OUTPUT.Default;
    this.composer.addPass(this.gtao);
    // Threshold above 1: only self-lit materials (lamps, neon, signs) bloom.
    this.bloom = new UnrealBloomPass(size, 0.4, 0.5, 1.0);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
  }

  setQuality(q: Quality): void {
    this.quality = q;
    const s = QUALITY[q];
    this.gtao.enabled = s.ssao;
    this.bloom.enabled = s.bloom;
    this.resize();
  }

  resize(): void {
    const ratio = QUALITY[this.quality].pixelRatio;
    const pr = Math.min(window.devicePixelRatio, ratio);
    this.renderer.setPixelRatio(pr);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(window.innerWidth, window.innerHeight);
  }

  render(): void {
    if (this.quality === 'low') this.renderer.render(this.scene, this.camera);
    else {
      const u = this.grade.uniforms;
      u.uTime!.value = (performance.now() % 100000) / 1000;
      (u.uTint!.value as THREE.Vector3).set(...activeGrade.tint);
      u.uSat!.value = activeGrade.saturation;
      u.uContrast!.value = activeGrade.contrast;
      (u.uShadow!.value as THREE.Vector3).set(...activeGrade.shadow);
      u.uHaze!.value = activeGrade.haze;
      (u.uHazeColor!.value as THREE.Vector3).set(...activeGrade.hazeColor);
      u.uVignette!.value = activeGrade.vignette;
      this.composer.render();
    }
  }
}
