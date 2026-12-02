import * as THREE from 'three';
import { BED_LEVEL, MAX_CHUNK, CHUNK_SIZE, RIVER_HALF_WIDTH, WATER_LEVEL } from './constants';

const LENGTH = (MAX_CHUNK * 2 + 1) * CHUNK_SIZE;

/** Tileable water normal map built from summed sine waves (no image files needed). */
function waterNormalMap(size = 256): THREE.DataTexture {
  const waves = [
    { fx: 2, fy: 3, a: 1.0, p: 0.3 },
    { fx: 5, fy: 2, a: 0.6, p: 1.7 },
    { fx: 3, fy: 7, a: 0.4, p: 4.1 },
    { fx: 9, fy: 5, a: 0.25, p: 2.2 },
  ];
  const height = (x: number, y: number) =>
    waves.reduce(
      (s, w) => s + w.a * Math.sin(2 * Math.PI * ((w.fx * x + w.fy * y) / size) + w.p),
      0,
    );
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = height(x + 1, y) - height(x - 1, y);
      const dy = height(x, y + 1) - height(x, y - 1);
      const len = Math.hypot(dx * 6, dy * 6, 1);
      const i = (y * size + x) * 4;
      data[i] = (-(dx * 6) / len) * 127.5 + 127.5;
      data[i + 1] = (-(dy * 6) / len) * 127.5 + 127.5;
      data[i + 2] = (1 / len) * 127.5 + 127.5;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** The Hooghly: murky reflective water, a riverbed and stone quay walls along both banks. */
export class River {
  readonly group = new THREE.Group();
  private readonly normals = waterNormalMap();

  constructor() {
    const width = RIVER_HALF_WIDTH * 2;
    this.normals.repeat.set(width / 40, LENGTH / 40);

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(width, LENGTH).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0x56583f, // silty Hooghly brown-green
        roughness: 0.08,
        metalness: 0.1,
        normalMap: this.normals,
        normalScale: new THREE.Vector2(0.12, 0.12),
        envMapIntensity: 1.4,
      }),
    );
    water.position.y = WATER_LEVEL;
    water.receiveShadow = true;

    const bed = new THREE.Mesh(
      new THREE.PlaneGeometry(width, LENGTH).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x2b2a22, roughness: 1 }),
    );
    bed.position.y = BED_LEVEL;

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.95 });
    const wallGeo = new THREE.BoxGeometry(1, -BED_LEVEL, LENGTH);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(side * (RIVER_HALF_WIDTH + 0.5), BED_LEVEL / 2, 0);
      wall.receiveShadow = true;
      wall.castShadow = true;
      this.group.add(wall);
    }
    this.group.add(water, bed);
  }

  update(time: number): void {
    // The river flows south (+z); the other axis adds a slow sideways shimmer.
    this.normals.offset.set(time * 0.002, -time * 0.012);
  }
}
