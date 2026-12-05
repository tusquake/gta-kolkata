import * as THREE from 'three';
import { groundHeightAt } from '../world/terrain';
import { BAIL_SHOP, bailQuote } from './bailBonds';
import { LathiSpots, type LathiKit } from './lathi';

/** Where the player stands to deal with the bondsman (metres). */
export const BAIL_RANGE = 3.2;

export interface PropsDeps {
  kit: LathiKit;
  getMoney(): number;
  addMoney(delta: number): void;
  stars(): number;
  setStars(n: number): void;
  /** Reputation (-100..100) of the neighbourhood around (x, z). */
  reputation(x: number, z: number): number;
  notify(title: string, sub: string, kind: 'good' | 'bad' | 'info'): void;
}

const mat = (c: number) => new THREE.MeshLambertMaterial({ color: c });

function bambooStick(): THREE.Group {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.035, 1.3, 7),
    new THREE.MeshLambertMaterial({ color: 0xc9a64a }),
  );
  stick.rotation.z = Math.PI / 2;
  stick.position.y = 0.45;
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 0.62, 20),
    new THREE.MeshBasicMaterial({
      color: 0xffd36b,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.05;
  g.add(stick, halo);
  return g;
}

function signTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#1d3b2f';
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#ffe9b8';
  g.textAlign = 'center';
  g.font = '700 54px sans-serif';
  g.fillText(BAIL_SHOP.bengali, 256, 66);
  g.font = '400 34px sans-serif';
  g.fillText(BAIL_SHOP.english, 256, 108);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** World props of the combat extras: lathi pickups and the bail bondsman's storefront. */
export class CombatProps {
  readonly group = new THREE.Group();
  readonly spots = new LathiSpots();
  private readonly sticks = new Map<string, THREE.Group>();
  private readonly ring: THREE.Mesh;
  private time = 0;

  constructor(private readonly deps: PropsDeps) {
    this.group.name = 'combat-props';
    for (const s of this.spots.spots) {
      const m = bambooStick();
      m.position.set(s.x, groundHeightAt(s.x, s.z), s.z);
      m.rotation.y = (s.x * 0.37) % Math.PI;
      this.group.add(m);
      this.sticks.set(s.id, m);
    }
    const y = groundHeightAt(BAIL_SHOP.x, BAIL_SHOP.z);
    const shop = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 3.5), mat(0xe3d6b6));
    body.position.y = 1.6;
    const awning = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.18, 1.7), mat(0x1d6b4f));
    awning.position.set(0, 3, -2.1);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.08), mat(0x5a3a1f));
    door.position.set(-1.2, 1.05, -1.77);
    const tex = signTexture();
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.85),
      tex ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : mat(0x1d3b2f),
    );
    sign.position.set(0.7, 2.55, -1.78);
    sign.rotation.y = Math.PI;
    shop.add(body, awning, door, sign);
    shop.position.set(BAIL_SHOP.x, y, BAIL_SHOP.z + 4.5);
    this.group.add(shop);
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.4, 28),
      new THREE.MeshBasicMaterial({
        color: 0x4ad991,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.set(BAIL_SHOP.x, y + 0.08, BAIL_SHOP.z);
    this.group.add(this.ring);
  }

  /** Per frame: bob and show the sticks, auto pick one up when walking over it. */
  update(dt: number, px: number, pz: number, onFoot: boolean, sacred: boolean): void {
    this.time += dt;
    this.spots.update(dt);
    for (const s of this.spots.spots) {
      const m = this.sticks.get(s.id)!;
      m.visible = this.spots.available(s.id) && Math.hypot(s.x - px, s.z - pz) < 150;
      m.children[0]!.position.y = 0.45 + Math.sin(this.time * 2 + s.x) * 0.05;
    }
    const near = this.nearShop(px, pz);
    (this.ring.material as THREE.MeshBasicMaterial).opacity = this.deps.stars() > 0 ? 0.85 : 0.35;
    this.ring.scale.setScalar(near ? 1 + Math.sin(this.time * 5) * 0.06 : 1);
    if (!onFoot || sacred) return;
    const spot = this.spots.nearby(px, pz);
    if (spot && this.deps.kit.pickUp()) {
      this.spots.take(spot.id);
      this.deps.notify(
        'লাঠি!',
        `Picked up a bamboo lathi ${spot.where}. Longer reach, harder hits, but it will crack`,
        'good',
      );
    }
  }

  nearShop(px: number, pz: number): boolean {
    return Math.hypot(BAIL_SHOP.x - px, BAIL_SHOP.z - pz) <= BAIL_RANGE;
  }

  /** Prompt text near the storefront, or ''. */
  prompt(px: number, pz: number): string {
    if (!this.nearShop(px, pz)) return '';
    const stars = this.deps.stars();
    if (stars === 0) return `${BAIL_SHOP.bengali} · ${BAIL_SHOP.english}: no cases against you`;
    const q = bailQuote(
      stars,
      this.deps.getMoney(),
      this.deps.reputation(BAIL_SHOP.x, BAIL_SHOP.z),
    );
    return q.clears > 0
      ? `E · জামিন (Bail): clear ${q.clears}★ for ₹${q.cost}`
      : `E · জামিন (Bail): ₹${q.perStar} per star, you cannot afford one yet`;
  }

  /** E at the storefront: pays to clear as many stars as the money covers. */
  interact(px: number, pz: number): boolean {
    if (!this.nearShop(px, pz)) return false;
    const stars = this.deps.stars();
    if (stars === 0) {
      this.deps.notify(BAIL_SHOP.bengali, 'The bondsman shrugs: no cases against you', 'info');
      return true;
    }
    const q = bailQuote(
      stars,
      this.deps.getMoney(),
      this.deps.reputation(BAIL_SHOP.x, BAIL_SHOP.z),
    );
    if (q.clears === 0) {
      this.deps.notify('টাকা কম', `Bail is ₹${q.perStar} per star. Come back with more`, 'bad');
      return true;
    }
    this.deps.addMoney(-q.cost);
    this.deps.setStars(q.remaining);
    this.deps.notify(
      BAIL_SHOP.bengali,
      q.remaining === 0
        ? `Bail paid: ₹${q.cost}. Your case is closed`
        : `Bail paid: ₹${q.cost} for ${q.clears}★. ${q.remaining}★ remain`,
      'good',
    );
    return true;
  }

  reset(): void {
    this.spots.reset();
  }
}
