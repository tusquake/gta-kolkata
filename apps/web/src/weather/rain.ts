import * as THREE from 'three';

const BOX = new THREE.Vector3(70, 45, 70);

const VERT = /* glsl */ `
  attribute float aEnd;
  uniform float uTime;
  uniform vec3 uCam;
  uniform vec3 uBox;
  uniform vec3 uVel;
  void main() {
    vec3 p = position + uVel * uTime;
    vec3 rel = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5;
    vec3 world = uCam + rel - uVel * 0.018 * aEnd; // tail trails behind the drop
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;
const FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  void main() { gl_FragColor = vec4(uColor, uAlpha); }
`;

/** GPU rain: streaks wrapped in a box around the camera, animated entirely in the vertex shader. */
export class RainSystem {
  readonly object = new THREE.LineSegments();
  private readonly mat: THREE.ShaderMaterial;
  private count = 0;

  constructor(count: number) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uCam: { value: new THREE.Vector3() },
        uBox: { value: BOX },
        uVel: { value: new THREE.Vector3(-3, -32, 1.5) },
        uColor: { value: new THREE.Color(0.72, 0.8, 0.88) },
        uAlpha: { value: 0 },
      },
    });
    this.object.material = this.mat;
    this.object.frustumCulled = false;
    this.object.visible = false;
    this.setCount(count);
  }

  /** (Re)builds the streak buffer; used by the quality setting. */
  setCount(n: number): void {
    if (n === this.count) return;
    this.count = n;
    const pos = new Float32Array(n * 6);
    const end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * BOX.x;
      const y = Math.random() * BOX.y;
      const z = Math.random() * BOX.z;
      pos.set([x, y, z, x, y, z], i * 6);
      end[i * 2 + 1] = 1;
    }
    this.object.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.object.geometry = g;
  }

  /** @param intensity 0..1 rain amount, @param tint colour to blend towards (fog colour). */
  update(time: number, cam: THREE.Vector3, intensity: number, tint: THREE.Color): void {
    this.object.visible = intensity > 0.01;
    this.mat.uniforms.uTime!.value = time;
    (this.mat.uniforms.uCam!.value as THREE.Vector3).copy(cam);
    this.mat.uniforms.uAlpha!.value = 0.12 + 0.4 * intensity;
    (this.mat.uniforms.uColor!.value as THREE.Color).setRGB(0.7, 0.78, 0.86).lerp(tint, 0.35);
  }
}
