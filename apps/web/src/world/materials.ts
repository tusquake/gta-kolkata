import * as THREE from 'three';
import { createDecoTexture, createFacadeTextures, createShopTextures } from './facade';
import { createPosterTexture } from './posters';

const CHUNK_TEX_REPEAT = 10; // ground texture tiles per 80-unit chunk

/** Procedural textures/materials shared by all chunks (real textures can replace these later). */
function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, base: string, n: number) {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = 40 + Math.random() * 40;
    g.fillStyle = `rgba(${v},${v},${v},0.35)`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}

export interface WorldMaterials {
  roadMarked: THREE.MeshStandardMaterial;
  roadPlain: THREE.MeshStandardMaterial;
  ground: THREE.MeshStandardMaterial;
  pavement: THREE.MeshStandardMaterial;
  facade: THREE.MeshStandardMaterial;
  shop: THREE.MeshStandardMaterial;
  /** Alpha-tested atlas of arches, lace railings, tiles, plants, laundry... */
  deco: THREE.MeshStandardMaterial;
  /** Hand-painted hoardings (cinema posters, wall ads); lit at night. */
  poster: THREE.MeshStandardMaterial;
  /** Cobblestone setts surface (decorative). */
  roadCobble: THREE.MeshStandardMaterial;
  /** Flush tram-track strip. */
  roadTram: THREE.MeshStandardMaterial;
  /** Multiplies the ground colour (season: lush monsoon green, dry summer dust...). */
  setGroundTint(c: THREE.Color): void;
  /** Lights the windows and shops: 0 by day, 1 at night. */
  setNight(n: number): void;
  /** 0 = dry, 1 = soaked: lowers roughness, darkens and reveals puddle reflections. */
  setWetness(w: number): void;
  /** Shop hours and power: 0..1 share of shops that are open, 0..1 grid power. */
  setShopState(open: number, power: number): void;
}

/** Roughness map: mostly white with dark blobs that become mirror-like puddles when wet. */
function puddleTexture(): THREE.CanvasTexture {
  const tex = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 8 + Math.random() * 22;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, '#141414');
      grad.addColorStop(0.7, '#2a2a2a');
      grad.addColorStop(1, '#ffffff');
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** Cobblestone setts: irregular rounded stones with dark grout and moss between. */
function cobbleTexture(): THREE.CanvasTexture {
  const t = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#2c2a28';
    g.fillRect(0, 0, 256, 256);
    const rows = 16;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 8;
      for (let k = -1; k < 17; k++) {
        const v = 78 + Math.random() * 46;
        const warm = Math.random() * 14;
        g.fillStyle = `rgb(${v + warm},${v + warm * 0.6},${v})`;
        const x = k * 16 + off + (Math.random() - 0.5) * 1.5;
        g.beginPath();
        g.roundRect(x + 1, r * 16 + 1.2, 14, 13.5, 3.5);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(x + 3, r * 16 + 2, 8, 2);
      }
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = 'rgba(60,90,40,0.28)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Tram track strip texture: setts with two steel rails and their grooves (u 0.3 and 0.7). */
function tramTexture(): THREE.CanvasTexture {
  const t = canvasTexture(128, 256, (g) => {
    g.fillStyle = '#3d3b39';
    g.fillRect(0, 0, 128, 256);
    for (let r = 0; r < 32; r++) {
      for (let k = 0; k < 8; k++) {
        const v = 70 + Math.random() * 40;
        g.fillStyle = `rgb(${v},${v - 3},${v - 8})`;
        g.fillRect(k * 16 + (r % 2) * 8 + 1, r * 8 + 1, 14, 6);
      }
    }
    for (const x of [38, 90]) {
      g.fillStyle = '#111';
      g.fillRect(x - 6, 0, 12, 256); // groove
      g.fillStyle = '#9aa0a6';
      g.fillRect(x - 2.5, 0, 5, 256); // rail head
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(x - 1, 0, 1.5, 256);
    }
  });
  t.wrapS = THREE.ClampToEdgeWrapping;
  return t;
}

export function createMaterials(): WorldMaterials {
  const marked = canvasTexture(128, 256, (g) => {
    speckle(g, 128, 256, '#3b3b3f', 1800);
    g.fillStyle = 'rgba(235,235,225,0.75)';
    g.fillRect(6, 0, 3, 256); // edge lines
    g.fillRect(119, 0, 3, 256);
    g.fillRect(62, 0, 4, 128); // dashed centre line
  });
  const plain = canvasTexture(128, 256, (g) => speckle(g, 128, 256, '#4a4846', 2400));
  const ground = canvasTexture(256, 256, (g) => speckle(g, 256, 256, '#6d6a60', 5000));
  ground.wrapS = THREE.RepeatWrapping;
  ground.repeat.set(CHUNK_TEX_REPEAT, CHUNK_TEX_REPEAT);

  const road = (map: THREE.Texture) =>
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.85,
      polygonOffset: true, // stops z-fighting with the ground at distance
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

  const paveTex = canvasTexture(128, 128, (g) => {
    speckle(g, 128, 128, '#9b9486', 1600);
    g.strokeStyle = 'rgba(40,36,30,0.5)'; // paving slab joints
    g.lineWidth = 2;
    for (let i = 0; i <= 128; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 128);
      g.moveTo(0, i);
      g.lineTo(128, i);
      g.stroke();
    }
  });
  paveTex.wrapS = THREE.RepeatWrapping;
  paveTex.repeat.set(1, 2.5);
  const pavement = new THREE.MeshStandardMaterial({
    map: paveTex,
    roughness: 0.92,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const roadMarked = road(marked);
  const roadPlain = road(plain);
  const roadCobble = road(cobbleTexture());
  roadCobble.roughness = 0.8;
  const roadTram = road(tramTexture());
  roadTram.polygonOffsetFactor = -5;
  roadTram.polygonOffsetUnits = -5;
  const deco = new THREE.MeshStandardMaterial({
    map: createDecoTexture(),
    vertexColors: true,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const posterTex = createPosterTexture();
  const poster = new THREE.MeshStandardMaterial({
    map: posterTex,
    emissiveMap: posterTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.04,
    vertexColors: true,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const groundTint = new THREE.Color(1, 1, 1);
  let wetNow = 0;
  const refreshGround = () => groundMat.color.copy(groundTint).multiplyScalar(1 - 0.3 * wetNow);
  const groundMat = new THREE.MeshStandardMaterial({ map: ground, roughness: 0.95 });
  const facadeTex = createFacadeTextures();
  const shopTex = createShopTextures();
  const wall = (t: { map: THREE.Texture; emissive: THREE.Texture }) =>
    new THREE.MeshStandardMaterial({
      map: t.map,
      emissiveMap: t.emissive,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      vertexColors: true,
      roughness: 0.95,
    });
  const facade = wall(facadeTex);
  const shop = wall(shopTex);
  const puddles = puddleTexture();
  let wasWet = false;
  let nightNow = 0;
  let shopOpen = 1;
  let shopPower = 1;
  const refreshShops = () => {
    const lit = (0.2 + 0.8 * shopOpen) * shopPower;
    shop.emissiveIntensity = (0.15 + nightNow * 1.6) * lit;
    // Closed shops show their shutters: the facade goes a flat steel grey.
    shop.color.setScalar(0.55 + 0.45 * shopOpen);
  };

  return {
    roadMarked,
    roadPlain,
    ground: groundMat,
    pavement,
    facade,
    shop,
    deco,
    poster,
    roadCobble,
    roadTram,
    setGroundTint(c: THREE.Color) {
      groundTint.copy(c);
      refreshGround();
    },
    setNight(n: number) {
      facade.emissiveIntensity = n * 1.5;
      nightNow = n;
      refreshShops();
      poster.emissiveIntensity = 0.04 + n * 0.75;
    },
    setShopState(open: number, power: number) {
      shopOpen = open;
      shopPower = power;
      refreshShops();
    },
    setWetness(w: number) {
      const wet = w > 0.03;
      pavement.roughness = 0.92 - 0.5 * w; // wet slabs shine too
      pavement.metalness = 0.12 * w;
      pavement.envMapIntensity = 1 + 0.8 * w;
      for (const m of [roadMarked, roadPlain, roadCobble, roadTram]) {
        m.roughness = 0.9 - 0.62 * w;
        m.metalness = 0.28 * w;
        m.color.setScalar(1 - 0.35 * w);
        m.envMapIntensity = 1 + w;
        if (wet !== wasWet) {
          m.roughnessMap = wet ? puddles : null; // swapping the map recompiles the shader once
          m.needsUpdate = true;
        }
      }
      wasWet = wet;
      groundMat.roughness = 0.95 - 0.3 * w;
      wetNow = w;
      refreshGround();
      facade.roughness = shop.roughness = deco.roughness = 0.95 - 0.3 * w;
    },
  };
}
