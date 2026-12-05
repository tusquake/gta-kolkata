import * as THREE from 'three';
import { DialogueUi } from '../dialogue/dialogueUi';
import type { ConversationLanguage } from '../dialogue/language';
import { DialogueSystem } from '../dialogue/picker';
import { loadDialogues, type DialogueLine } from '../dialogue/types';
import { generateVariants } from '../dialogue/variants';

/**
 * Game-facing dialogue helper: picks a line for a context (respecting cooldowns) and shows it as
 * a subtitle plus a speech bubble that follows a world-space anchor.
 */
export class DialogueDirector {
  readonly system = new DialogueSystem([...loadDialogues(), ...generateVariants()]);
  private readonly ui = new DialogueUi();
  private readonly v = new THREE.Vector3();
  /** Called with every line that is actually shown (the phrasebook listens here). */
  onLine: ((line: DialogueLine) => void) | null = null;
  /** Called to voice a line; distance is metres from the camera to the speaker. */
  onSpeak: ((line: DialogueLine, distance: number, lang: ConversationLanguage) => void) | null =
    null;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  /** Language characters converse in (Settings: Conversation language). */
  get language(): ConversationLanguage {
    return this.ui.language;
  }
  set language(lang: ConversationLanguage) {
    this.ui.language = lang;
  }

  /** Returns the line that was shown, or null when cooling down / no line for that context. */
  say(
    context: string,
    anchor?: { id: string; position: () => THREE.Vector3 | null },
    opts: { subtitle?: boolean } = {},
  ): DialogueLine | null {
    const line = this.system.pick(context);
    if (!line) return null;
    this.onLine?.(line);
    if (opts.subtitle !== false) this.ui.subtitle(line);
    const where = anchor?.position();
    if (where) this.onSpeak?.(line, where.distanceTo(this.camera.position), this.language);
    else if (context.startsWith('mission-') || context.startsWith('taxi-'))
      this.onSpeak?.(line, 2, this.language);
    if (anchor) {
      this.ui.bubble(anchor.id, line, () => {
        const p = anchor.position();
        if (!p) return { x: 0, y: 0, visible: false };
        this.v.copy(p).project(this.camera);
        const visible =
          this.v.z > -1 && this.v.z < 1 && Math.abs(this.v.x) < 1.1 && Math.abs(this.v.y) < 1.1;
        return {
          x: ((this.v.x + 1) / 2) * window.innerWidth,
          y: ((1 - this.v.y) / 2) * window.innerHeight,
          visible,
        };
      });
    }
    return line;
  }

  /** Shows and voices a ready-made line (stop announcements) without picking from the data. */
  showLine(line: DialogueLine, distance = 2): void {
    this.onLine?.(line);
    this.ui.subtitle(line);
    this.onSpeak?.(line, distance, this.language);
  }

  update(): void {
    this.ui.update();
  }
}
