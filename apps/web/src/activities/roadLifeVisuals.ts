import * as THREE from 'three';
import { BAY_LENGTH, BAY_WIDTH, type ParkingBay } from './parking';

const mat = (c: number) => new THREE.MeshLambertMaterial({ color: c });

/** Shared white radial glow used for camera flashes. */
function flashTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}

export interface CameraPost {
  group: THREE.Group;
  flash: THREE.Sprite;
  /** Camera box position in world space (for distance checks). */
  box: THREE.Vector3;
}

let flashTex: THREE.Texture | null = null;

/**
 * A roadside enforcement camera: grey pole, arm over the road and a box with a lens, plus a hidden
 * flash sprite. `red` boxes (red-light cameras) have a red lens, speed cameras a yellow one.
 * (x, z) is the foot of the pole; the arm reaches towards (tx, tz).
 */
export function buildCameraPost(
  x: number,
  z: number,
  tx: number,
  tz: number,
  red: boolean,
): CameraPost {
  const group = new THREE.Group();
  const dx = tx - x;
  const dz = tz - z;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.4, 0.2), mat(0x8d949b));
  pole.position.set(0, 2.7, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.6), mat(0x8d949b));
  arm.position.set(0, 5.3, 1.3);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 1.2), mat(0x3a4048));
  box.position.set(0, 5.1, 2.5);
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.17, 12),
    new THREE.MeshBasicMaterial({ color: red ? 0xff3b30 : 0xffd23a, toneMapped: false }),
  );
  lens.position.set(0, 5.1, 3.11);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.7, 0.06),
    new THREE.MeshBasicMaterial({ color: red ? 0xd93a2e : 0xf4f1e6 }),
  );
  sign.position.set(0, 3.3, 0.14);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.3, 16),
    new THREE.MeshBasicMaterial({ color: red ? 0xffffff : 0xd93a2e, side: THREE.DoubleSide }),
  );
  ring.position.set(0, 3.3, 0.18);
  flashTex ??= flashTexture();
  const flash = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: flashTex,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  flash.scale.set(6, 6, 1);
  flash.position.set(0, 5.1, 3.4);
  flash.visible = false;
  group.add(pole, arm, box, lens, sign, ring, flash);
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(ux, uz); // local +z points at the road
  group.updateMatrixWorld(true);
  return { group, flash, box: new THREE.Vector3(x + ux * 2.5, 5.1, z + uz * 2.5) };
}

let bayTex: THREE.Texture | null = null;

function bayTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.strokeStyle = '#f4f4ee';
    g.lineWidth = 8;
    g.strokeRect(6, 6, 244, 116);
    g.fillStyle = 'rgba(244,244,238,0.75)';
    g.font = 'bold 84px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('P', 128, 68);
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

/** Painted parking bays (a white outline and a P) lying on the road. */
export function buildParkingBays(bays: readonly ParkingBay[]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'parking-bays';
  bayTex ??= bayTexture();
  const geo = new THREE.PlaneGeometry(BAY_LENGTH, BAY_WIDTH);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({
    map: bayTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -8,
    polygonOffsetUnits: -8,
  });
  for (const b of bays) {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(b.x, 0.14, b.z);
    mesh.rotation.y = b.heading - Math.PI / 2;
    g.add(mesh);
  }
  return g;
}

/** A small traffic-police booth where fines are paid. */
export function buildBooth(): THREE.Group {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.2), mat(0xf2f0e6));
  walls.position.y = 1.2;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 2.8), mat(0x2f5fa8));
  roof.position.y = 2.55;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.35, 2.24), mat(0x2f5fa8));
  stripe.position.y = 1.0;
  const window_ = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.7, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x9fd4ff }),
  );
  window_.position.set(0, 1.7, 1.12);
  g.add(walls, roof, stripe, window_);
  return g;
}
