import * as THREE from 'three';

type V3 = [number, number, number];

function normalOf(a: V3, b: V3, c: V3): V3 {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

/** Accumulates quads into one indexed BufferGeometry (positions, normals, UVs, vertex colours). */
export class MeshBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];

  get vertexCount(): number {
    return this.pos.length / 3;
  }

  /**
   * Adds a quad. Corners go bottom-left, bottom-right, top-right, top-left as seen from outside;
   * `n` is the outward normal; `uvs` are the matching texture coordinates.
   */
  quad(corners: [V3, V3, V3, V3], n: V3, uvs: [number, number][], color: THREE.Color): void {
    const base = this.vertexCount;
    corners.forEach((p, i) => {
      this.pos.push(...p);
      this.nor.push(...n);
      this.uv.push(...uvs[i]!);
      this.col.push(color.r, color.g, color.b);
    });
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /**
   * Axis-aligned box with all faces mapped to one texel (plain trim, roofs, tanks, AC units).
   */
  solid(min: V3, max: V3, color: THREE.Color, texel: [number, number] = [0.008, 0.992]): void {
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    const u = (): [number, number][] => [texel, texel, texel, texel];
    this.quad(
      [
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
        [x0, y1, z0],
      ],
      [0, 1, 0],
      u(),
      color,
    ); // top
    this.quad(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      [0, 0, 1],
      u(),
      color,
    ); // +z
    this.quad(
      [
        [x1, y0, z0],
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
      ],
      [0, 0, -1],
      u(),
      color,
    ); // -z
    this.quad(
      [
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
      ],
      [1, 0, 0],
      u(),
      color,
    ); // +x
    this.quad(
      [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ],
      [-1, 0, 0],
      u(),
      color,
    ); // -x
  }

  /** Triangle with an automatic normal (corners counter-clockwise seen from outside). */
  tri(a: V3, b: V3, c: V3, uvs: [number, number][], color: THREE.Color): void {
    const n = normalOf(a, b, c);
    const base = this.vertexCount;
    [a, b, c].forEach((p, i) => {
      this.pos.push(...p);
      this.nor.push(...n);
      this.uv.push(...uvs[i]!);
      this.col.push(color.r, color.g, color.b);
    });
    this.idx.push(base, base + 1, base + 2);
  }

  /** Quad with an automatic normal; corners bottom-left, bottom-right, top-right, top-left. */
  quadAuto(corners: [V3, V3, V3, V3], uvs: [number, number][], color: THREE.Color): void {
    this.quad(corners, normalOf(corners[0], corners[1], corners[3]), uvs, color);
  }

  /** Upright n-sided prism (tanks, columns, finials) mapped to one texel. */
  cylinder(
    cx: number,
    y0: number,
    cz: number,
    r: number,
    h: number,
    seg: number,
    color: THREE.Color,
    texel: [number, number] = [0.008, 0.992],
    r1 = r,
  ): void {
    const ring = (k: number): [number, number] => [
      Math.cos((k / seg) * Math.PI * 2),
      Math.sin((k / seg) * Math.PI * 2),
    ];
    for (let k = 0; k < seg; k++) {
      const [c0, s0] = ring(k);
      const [c1, s1] = ring(k + 1);
      const a: V3 = [cx + c0 * r, y0, cz + s0 * r];
      const b: V3 = [cx + c1 * r, y0, cz + s1 * r];
      const c: V3 = [cx + c1 * r1, y0 + h, cz + s1 * r1];
      const d: V3 = [cx + c0 * r1, y0 + h, cz + s0 * r1];
      // Outward is -(tangent x up): wind so the normal points away from the axis.
      this.quadAuto([b, a, d, c], [texel, texel, texel, texel], color);
      if (r1 > 0.001)
        this.tri(
          [cx, y0 + h, cz],
          [cx + c1 * r1, y0 + h, cz + s1 * r1],
          [cx + c0 * r1, y0 + h, cz + s0 * r1],
          [texel, texel, texel],
          color,
        );
    }
  }

  /** Pyramid / hipped roof over a rectangle (apex offset allowed). */
  pyramid(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y: number,
    h: number,
    color: THREE.Color,
    texel: [number, number] = [0.008, 0.992],
    tx = 0,
    tz = 0,
  ): void {
    const ax = (x0 + x1) / 2 + tx;
    const az = (z0 + z1) / 2 + tz;
    const apex: V3 = [ax, y + h, az];
    const t = [texel, texel, texel];
    this.tri([x0, y, z1], [x1, y, z1], apex, t, color);
    this.tri([x1, y, z0], [x0, y, z0], apex, t, color);
    this.tri([x1, y, z1], [x1, y, z0], apex, t, color);
    this.tri([x0, y, z0], [x0, y, z1], apex, t, color);
  }

  /** Low-poly foliage blob (stretched octahedron). */
  blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, color: THREE.Color) {
    const t: [number, number][] = [
      [0.008, 0.992],
      [0.008, 0.992],
      [0.008, 0.992],
    ];
    const top: V3 = [cx, cy + ry, cz];
    const bot: V3 = [cx, cy - ry * 0.7, cz];
    const ring: V3[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      ring.push([cx + Math.cos(a) * rx, cy, cz + Math.sin(a) * rz]);
    }
    for (let k = 0; k < 6; k++) {
      const a = ring[k]!;
      const b = ring[(k + 1) % 6]!;
      this.tri(b, a, top, t, color);
      this.tri(a, b, bot, t, color);
    }
  }

  build(): THREE.BufferGeometry | null {
    if (this.idx.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}
