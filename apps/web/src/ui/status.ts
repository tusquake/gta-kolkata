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

  /** True when the API and database both report OK. */
  get healthy(): boolean {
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
    li.hidden = state === 'ok' && HIDE_WHEN_OK.has(key);
    li.textContent = state === 'fail' ? text : shortLabel(key, text);
  }

  /** Polls the API health endpoint and updates the API + DB rows. */
  async pollHealth(intervalMs = 5000): Promise<void> {
    const check = async () => {
      const r = await fetchHealth();
      if (!r.ok) {
        this.set('api', 'fail', `API: unreachable (${r.error})`);
        this.set('db', 'pending', 'Database: unknown');
        return;
      }
      this.set('api', 'ok', `API: up ${Math.round(r.data.uptime)}s`);
      this.set(
        'db',
        r.data.db.connected ? 'ok' : 'fail',
        r.data.db.connected ? 'Database: connected' : `Database: ${r.data.db.error ?? 'down'}`,
      );
    };
    this.set('api', 'pending', 'API: checking…');
    this.set('db', 'pending', 'Database: checking…');
    await check();
    setInterval(check, intervalMs);
  }
}

function shortLabel(key: string, text: string): string {
  if (key === 'api') return 'API';
  if (key === 'db') return 'DB';
  if (key === 'time') return text.split(' · ').slice(0, 2).join(' · '); // "60 fps · 15:41"
  return text;
}
