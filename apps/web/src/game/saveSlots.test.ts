import { describe, expect, it } from 'vitest';
import {
  AUTO_SLOT,
  SlotStore,
  defaultSlotName,
  formatPlayTime,
  latestSlot,
  summarize,
  validateMeta,
} from './saveSlots';
import type { SaveData } from '../net/saveClient';

const fake = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    m,
  };
};
const save = (savedAt: number, money = 10): SaveData => ({
  version: 1,
  savedAt,
  player: { x: 1, y: 1, z: 1 },
  mode: 'onFoot',
  money,
  chaos: 0,
  hour: 8,
  missions: { current: null, completed: ['a', 'b'], collected: [] },
});

describe('SlotStore', () => {
  it('shows the pre-slots single save as slot 1 without any migration step', () => {
    const s = fake();
    s.setItem('gta-kolkata:slot1', JSON.stringify(save(500, 77)));
    const store = new SlotStore(s);
    const sum = store.summary('slot1');
    expect(sum).toMatchObject({
      empty: false,
      money: 77,
      savedAt: 500,
      missionsDone: 2,
      name: 'Save 1',
    });
    expect(store.summary('slot2').empty).toBe(true);
  });

  it('keeps meta and lists three slots plus autosave', () => {
    const s = fake();
    s.setItem('gta-kolkata:slot2', JSON.stringify(save(900)));
    const store = new SlotStore(s);
    store.putMeta('slot2', {
      name: 'Before the Puja',
      playSeconds: 3725,
      thumb: 'data:image/jpeg;base64,AAAA',
    });
    const list = store.list();
    expect(list.map((l) => l.slot)).toEqual(['slot1', 'slot2', 'slot3', AUTO_SLOT]);
    expect(list[1]).toMatchObject({ name: 'Before the Puja', playSeconds: 3725 });
    expect(list[1]!.thumb).toContain('data:image/jpeg');
  });

  it('delete removes data and meta, and ignores unknown slot ids', () => {
    const s = fake();
    s.setItem('gta-kolkata:slot3', JSON.stringify(save(1)));
    const store = new SlotStore(s);
    store.putMeta('slot3', { name: 'x', playSeconds: 1, thumb: '' });
    store.remove('slot3');
    expect(store.summary('slot3').empty).toBe(true);
    expect(s.m.size).toBe(0);
    store.putMeta('../evil', { name: 'x', playSeconds: 1, thumb: '' });
    expect(s.m.size).toBe(0);
  });

  it('ignores corrupt data and hostile metadata', () => {
    const s = fake();
    s.setItem('gta-kolkata:slot1', '{bad');
    s.setItem('gta-kolkata:slotmeta:slot1', '"x"');
    expect(new SlotStore(s).summary('slot1').empty).toBe(true);
    expect(validateMeta({ name: 5, playSeconds: -3, thumb: 'http://evil/x.png' })).toEqual({
      name: '',
      playSeconds: 0,
      thumb: '',
    });
    expect(validateMeta({ thumb: 'data:image/png;base64,' + 'A'.repeat(70000) })!.thumb).toBe('');
  });

  it('retries without the thumbnail when storage is full', () => {
    const s = fake();
    let first = true;
    const store = new SlotStore({
      ...s,
      setItem: (k: string, v: string) => {
        if (first && v.includes('data:image')) {
          first = false;
          throw new Error('quota');
        }
        s.setItem(k, v);
      },
    });
    s.setItem('gta-kolkata:slot1', JSON.stringify(save(1)));
    store.putMeta('slot1', { name: 'n', playSeconds: 5, thumb: 'data:image/jpeg;base64,AA' });
    expect(store.summary('slot1')).toMatchObject({ name: 'n', thumb: '' });
  });
});

describe('helpers', () => {
  it('latestSlot picks the newest non-empty slot', () => {
    const a = summarize('slot1', save(10), null);
    const b = summarize('auto', save(20), null);
    const c = summarize('slot2', null, null);
    expect(latestSlot([a, b, c])).toBe('auto');
    expect(latestSlot([c])).toBeNull();
  });
  it('formats play time and names slots bilingually', () => {
    expect(formatPlayTime(30)).toBe('<1m');
    expect(formatPlayTime(720)).toBe('12m');
    expect(formatPlayTime(3725)).toBe('1h 02m');
    expect(formatPlayTime(NaN)).toBe('<1m');
    expect(defaultSlotName('slot2', 'bn')).toBe('সেভ 2');
    expect(defaultSlotName('auto')).toBe('Autosave');
  });
});
