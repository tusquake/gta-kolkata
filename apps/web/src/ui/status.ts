import { fetchHealth } from '../net/api';

type State = 'ok' | 'fail' | 'pending';

/** Rows that stay hidden while healthy so the corner pill stays tiny. */
const HIDE_WHEN_OK = new Set(['gl', 'phys', 'quality', 'assets', 'audio', 'weather']);

/**
 * Compact status pill (top-left): short labels with a coloured dot each. The full text of every
 * row is in its tooltip, and failures always show their full message.
 */
export class StatusPanel {
  private readonly list = document.getElementById('status') as HTMLUListElement;
  private readonly rows = new Map<string, HTMLLIElement>();
  private readonly states = new Map<string, State>();

  /** True when there is no API at all (a static deploy): the game runs on browser storage. */
  private offline = false;

  /** True when the API and database both report OK, or there is simply no API (offline mode). */
  get healthy(): boolean {
    if (this.offline) return true;
    return this.states.get('api') === 'ok' && this.states.get('db') === 'ok';
  }

  set(key: string, state: State, text: string): void {
    let li = this.rows.get(key);
    if (!li) {
      li = document.createElement('li');
      this.rows.set(key, li);
      this.list.appendChild(li);
    }
    this.states.set(key, state);
    li.className = state;
    li.title = text;
    li.hidden =
      (state === 'ok' && HIDE_WHEN_OK.has(key)) ||
      (this.offline && (key === 'api' || key === 'db'));
    li.textContent = state === 'fail' ? text : shortLabel(key, text);
  }

  /**
   * Polls the API health endpoint and updates the API + DB rows. With no API (for example the
   * free static deploy) the rows are hidden and polling slows to once every 30 s: that is a normal
   * state, not an error.
   */
  async pollHealth(intervalMs = 5000): Promise<void> {
    const check = async () => {
      const r = await fetchHealth();
      if (!r.ok) {
        this.offline = true;
        this.set('api', 'pending', 'Offline mode: saves stay in this browser');
        this.set('db', 'pending', 'Offline mode');
        return;
      }
      this.offline = false;
      this.set('api', 'ok', `API: up ${Math.round(r.data.uptime)}s`);
      this.set(
        'db',
        r.data.db.connected ? 'ok' : 'fail',
        r.data.db.connected ? 'Database: connected' : `Database: ${r.data.db.error ?? 'down'}`,
      );
    };
    const loop = async () => {
      await check();
      setTimeout(() => void loop(), this.offline ? 30_000 : intervalMs);
    };
    this.set('api', 'pending', 'API: checking…');
    this.set('db', 'pending', 'Database: checking…');
    await loop();
  }
}

function shortLabel(key: string, text: string): string {
  if (key === 'api') return 'API';
  if (key === 'db') return 'DB';
  if (key === 'time') return text.split(' · ').slice(0, 2).join(' · '); // "60 fps · 15:41"
  return text;
}
