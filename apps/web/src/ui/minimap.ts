import { ROADS } from '../world/roadData';

const SIZE = 210;
const WORLD = 880; // map spans -440..440
const SCALE = 0.9; // minimap pixels per world unit

export interface Blip {
  x: number;
  z: number;
  color: string;
  shape?: 'dot' | 'diamond' | 'square';
  /** Draw an arrow on the rim when off the map. */
  edge?: boolean;
}

/** Rotating circular minimap. The static city (roads, river, landmarks) is drawn once. */
export class Minimap {
  private readonly canvas = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  private readonly base = document.createElement('canvas');

  constructor() {
    this.canvas.id = 'minimap';
    this.canvas.width = this.canvas.height = SIZE * Math.min(window.devicePixelRatio, 2);
    document.body.appendChild(this.canvas);
    this.g = this.canvas.getContext('2d')!;
    this.base.width = this.base.height = WORLD;
    this.drawBase();
  }

  private full: HTMLCanvasElement | null = null;

  get isFullOpen(): boolean {
    return !!this.full && !this.full.hidden;
  }

  /** Full-screen north-up city map (key G). */
  toggleFull(): void {
    if (!this.full) {
      const c = document.createElement('canvas');
      c.id = 'worldmap';
      c.hidden = true;
      c.addEventListener('click', () => this.toggleFull());
      document.body.appendChild(c);
      this.full = c;
    }
    this.full.hidden = !this.full.hidden;
  }

  drawFull(px: number, pz: number, yaw: number, blips: Blip[]): void {
    const c = this.full;
    if (!c || c.hidden) return;
    const side = Math.floor(Math.min(window.innerWidth, window.innerHeight) * 0.94);
    const ratio = Math.min(window.devicePixelRatio, 2);
    if (c.width !== side * ratio) {
      c.width = c.height = side * ratio;
      c.style.width = c.style.height = `${side}px`;
    }
    const g = c.getContext('2d')!;
    const k = side / WORLD;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.drawImage(this.base, 0, 0, side, side);
    for (const b of blips) {
      const x = (b.x + WORLD / 2) * k;
      const z = (b.z + WORLD / 2) * k;
      g.fillStyle = b.color;
      g.strokeStyle = '#111';
      g.lineWidth = 1.2;
      g.beginPath();
      if (b.shape === 'diamond') {
        g.moveTo(x, z - 6);
        g.lineTo(x + 5, z);
        g.lineTo(x, z + 6);
        g.lineTo(x - 5, z);
        g.closePath();
      } else if (b.shape === 'square') g.rect(x - 4, z - 4, 8, 8);
      else g.arc(x, z, 4, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // You: arrow pointing the way the camera looks (view dir = -(sin yaw, cos yaw)).
    g.save();
    g.translate((px + WORLD / 2) * k, (pz + WORLD / 2) * k);
    g.rotate(-yaw + Math.PI);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#111';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -11);
    g.lineTo(8, 9);
    g.lineTo(0, 4);
    g.lineTo(-8, 9);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
    g.fillStyle = '#fff';
    g.font = '600 13px system-ui, sans-serif';
    g.fillText('N ↑   Hooghly river in blue   I or click to close', 12, side - 12);
  }

  private drawBase(): void {
    const g = this.base.getContext('2d')!;
    const px = (v: number) => v + WORLD / 2;
    g.fillStyle = '#2a3141';
    g.fillRect(0, 0, WORLD, WORLD);
    g.fillStyle = '#34628a'; // the Hooghly
    g.fillRect(px(-40), 0, 80, WORLD);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const kind of ['lane', 'street', 'avenue', 'bridge'] as const) {
      g.strokeStyle = kind === 'bridge' ? '#d9c36a' : kind === 'avenue' ? '#e9e6dc' : '#b7b4aa';
      for (const r of ROADS.filter((q) => q.kind === kind)) {
        g.lineWidth = Math.max(2, r.width * 0.55);
        g.beginPath();
        r.points.forEach(([x, , z], i) => (i ? g.lineTo(px(x), px(z)) : g.moveTo(px(x), px(z))));
        g.stroke();
      }
    }
    const blob = (x: number, z: number, r: number, c: string) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(px(x), px(z), r, 0, Math.PI * 2);
      g.fill();
    };
    blob(210, 100, 22, '#3d7a3a'); // Maidan / Victoria
    blob(155, -301, 24, '#4ea04a'); // stadium
    blob(385, 300, 24, '#9aa7b3'); // Science City
    blob(115, 140, 22, '#b3303a'); // pandals
  }

  /**
   * @param yaw camera yaw so the map rotates with the view (up = where you look)
   * @param blips things to mark
   */
  draw(px: number, pz: number, yaw: number, blips: Blip[]): void {
    const g = this.g;
    const ratio = this.canvas.width / SIZE;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, SIZE, SIZE);
    g.save();
    g.translate(SIZE / 2, SIZE / 2);
    g.rotate(yaw);
    g.scale(SCALE, SCALE);
    g.drawImage(this.base, -(px + WORLD / 2), -(pz + WORLD / 2));
    for (const b of blips) {
      const dx = b.x - px;
      const dz = b.z - pz;
      const inside = Math.hypot(dx, dz) * SCALE < SIZE / 2 - 8;
      if (!inside && !b.edge) continue;
      g.fillStyle = b.color;
      g.strokeStyle = '#111';
      g.lineWidth = 1.2;
      let x = dx;
      let z = dz;
      if (!inside) {
        const d = Math.hypot(dx, dz) || 1;
        const rim = (SIZE / 2 - 9) / SCALE;
        x = (dx / d) * rim;
        z = (dz / d) * rim;
      }
      g.beginPath();
      if (b.shape === 'diamond') {
        g.moveTo(x, z - 6);
        g.lineTo(x + 5, z);
        g.lineTo(x, z + 6);
        g.lineTo(x - 5, z);
        g.closePath();
      } else if (b.shape === 'square') g.rect(x - 4, z - 4, 8, 8);
      else g.arc(x, z, 4, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.restore();
    // Player arrow in the centre, always pointing up.
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#111';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(SIZE / 2, SIZE / 2 - 9);
    g.lineTo(SIZE / 2 + 6, SIZE / 2 + 7);
    g.lineTo(SIZE / 2, SIZE / 2 + 3);
    g.lineTo(SIZE / 2 - 6, SIZE / 2 + 7);
    g.closePath();
    g.fill();
    g.stroke();
  }
}
