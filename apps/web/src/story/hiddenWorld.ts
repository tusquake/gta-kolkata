import * as THREE from 'three';
import { CharacterModel } from '../characters/characterModel';
import { groundHeightAt } from '../world/terrain';
import { HIDDEN_SPECS, inHours, type HiddenSpec } from './hiddenMissions';

/**
 * Visible parts of the hidden missions: a weathered signboard for the 'read' ones and a person
 * for the 'talk' ones, who is only standing there during their hour window.
 */
export class HiddenWorld {
  readonly group = new THREE.Group();
  private readonly people = new Map<string, CharacterModel>();
  private readonly signs = new Map<string, THREE.Group>();
  private time = 0;

  constructor() {
    this.group.name = 'hidden-world';
    for (const s of HIDDEN_SPECS) {
      const y = groundHeightAt(s.at.x, s.at.z);
      if (s.kind === 'read') {
        const g = new THREE.Group();
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.07, 1.9, 6),
          new THREE.MeshLambertMaterial({ color: 0x5a3a1f }),
        );
        post.position.y = 0.95;
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 0.7, 0.07),
          new THREE.MeshLambertMaterial({ color: 0xcaa86a }),
        );
        board.position.y = 1.9;
        g.add(post, board);
        g.position.set(s.at.x, y, s.at.z);
        g.rotation.y = 0.6;
        this.group.add(g);
        this.signs.set(s.missionId, g);
      } else if (s.kind === 'talk' && s.look) {
        const m = new CharacterModel(s.look.kurta, s.look.skin, s.look.trousers, {
          height: s.look.child ? 0.7 : 0.96,
          style: s.look.child ? 'tshirt' : 'dhuti',
          hair: s.look.child ? 'short' : 'topi',
          hairColor: s.look.child ? 0x15110e : 0x8a8a8a,
        });
        m.setDetail(true);
        m.root.position.set(s.at.x, y + 0.1, s.at.z);
        m.root.visible = false;
        this.group.add(m.root);
        this.people.set(s.missionId, m);
      }
    }
  }

  private spec(id: string): HiddenSpec | undefined {
    return HIDDEN_SPECS.find((s) => s.missionId === id);
  }

  /** Shows each person only inside their hour window and when the player is within 120 m. */
  update(dt: number, hour: number, px: number, pz: number): void {
    this.time += dt;
    for (const [id, m] of this.people) {
      const s = this.spec(id)!;
      const d = Math.hypot(s.at.x - px, s.at.z - pz);
      const show = inHours(hour, s.hours) && d < 120;
      m.root.visible = show;
      if (!show) continue;
      if (d < 14) m.root.rotation.y = Math.atan2(px - s.at.x, pz - s.at.z);
      m.animate(dt, 0, false);
    }
  }
}
