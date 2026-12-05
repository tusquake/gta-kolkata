import * as THREE from 'three';

/**
 * One shared set of instanced meshes (boxes, tyres, spheres) that every people system draws its
 * little figures with: cyclists, rickshaw pullers, handcarts, playing kids and their balls. However
 * many of them are on screen this costs three draw calls in total.
 */
export class PartsBatch {
  readonly group = new THREE.Group();
  private readonly box: THREE.InstancedMesh;
  private readonly tyre: THREE.InstancedMesh;
  private readonly ball: THREE.InstancedMesh;
  private nBox = 0;
  private nTyre = 0;
  private nBall = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();

  constructor(
    private readonly capBox = 192,
    private readonly capTyre = 40,
    private readonly capBall = 56,
  ) {
    this.group.name = 'people-parts';
    const mat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    this.box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(), capBox);
    const tyreGeo = new THREE.TorusGeometry(1, 0.12, 6, 14);
    tyreGeo.rotateY(Math.PI / 2); // axle along local x
    this.tyre = new THREE.InstancedMesh(tyreGeo, mat(), capTyre);
    this.ball = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat(), capBall);
    for (const mesh of [this.box, this.tyre, this.ball]) {
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.count = 0;
      // Allocate the per-instance colour buffer up front.
      mesh.setColorAt(0, this.c.set(0xffffff));
      this.group.add(mesh);
    }
  }

  get counts(): { box: number; tyre: number; ball: number } {
    return { box: this.nBox, tyre: this.nTyre, ball: this.nBall };
  }

  begin(): void {
    this.nBox = this.nTyre = this.nBall = 0;
  }

  private put(
    mesh: THREE.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rx: number,
    ry: number,
    color: number,
  ): void {
    this.e.set(rx, ry, 0, 'YXZ');
    this.q.setFromEuler(this.e);
    this.p.set(x, y, z);
    this.s.set(sx, sy, sz);
    this.m.compose(this.p, this.q, this.s);
    mesh.setMatrixAt(i, this.m);
    mesh.setColorAt(i, this.c.set(color));
  }

  /** A box centred at (x, y, z) with the given size, pitched by rx and turned by ry. */
  addBox(
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    ry: number,
    color: number,
    rx = 0,
  ): void {
    if (this.nBox >= this.capBox) return;
    this.put(this.box, this.nBox++, x, y, z, sx, sy, sz, rx, ry, color);
  }

  /** A wheel (tyre ring) of radius r, axle across the heading `ry`. */
  addTyre(x: number, y: number, z: number, r: number, ry: number, color = 0x1b1b1b): void {
    if (this.nTyre >= this.capTyre) return;
    this.put(this.tyre, this.nTyre++, x, y, z, r, r, r, 0, ry, color);
  }

  addBall(x: number, y: number, z: number, r: number, color: number): void {
    if (this.nBall >= this.capBall) return;
    this.put(this.ball, this.nBall++, x, y, z, r, r, r, 0, 0, color);
  }

  end(): void {
    for (const [mesh, n] of [
      [this.box, this.nBox],
      [this.tyre, this.nTyre],
      [this.ball, this.nBall],
    ] as const) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.visible = n > 0;
    }
  }
}
