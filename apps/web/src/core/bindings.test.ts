import { describe, expect, it } from 'vitest';
import { ACTIONS, Bindings, RESERVED_CODES, codeLabel } from './bindings';

const mem = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    m,
  };
};

describe('Bindings', () => {
  it('defaults are unique and never reserved', () => {
    const codes = ACTIONS.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(RESERVED_CODES.has(c)).toBe(false);
    const ids = ACTIONS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('translates physical keys to the canonical code of their action', () => {
    const b = new Bindings(mem());
    expect(b.translate('KeyF')).toBe('KeyF');
    expect(b.set('enter', 'KeyZ')).toEqual({ ok: true });
    expect(b.translate('KeyZ')).toBe('KeyF');
    expect(b.translate('KeyF')).toBeNull(); // old key no longer does anything
    expect(b.translate('KeyZ' + 'x')).toBe('KeyZx'); // unknown keys pass through
    expect(b.translate('Backquote')).toBe('Backquote'); // cheat key untouched
  });

  it('swaps on conflict', () => {
    const b = new Bindings(mem());
    expect(b.set('enter', 'KeyE')).toEqual({ ok: true, swappedWith: 'mission' });
    expect(b.codeFor('enter')).toBe('KeyE');
    expect(b.codeFor('mission')).toBe('KeyF');
    expect(b.translate('KeyE')).toBe('KeyF');
    expect(b.translate('KeyF')).toBe('KeyE');
  });

  it('rejects reserved, invalid and unknown', () => {
    const b = new Bindings(mem());
    expect(b.set('enter', 'Backquote')).toEqual({ ok: false, reason: 'reserved' });
    expect(b.set('enter', 'F3')).toEqual({ ok: false, reason: 'reserved' });
    expect(b.set('enter', 'a b')).toEqual({ ok: false, reason: 'invalid' });
    expect(b.set('nope', 'KeyZ')).toEqual({ ok: false, reason: 'unknown' });
    expect(b.isDefault('enter')).toBe(true);
  });

  it('persists only overrides and restores them', () => {
    const s = mem();
    const b = new Bindings(s);
    b.set('horn', 'KeyZ');
    expect(JSON.parse(s.m.get('gta-kolkata:bindings')!)).toEqual({ horn: 'KeyZ' });
    expect(new Bindings(s).codeFor('horn')).toBe('KeyZ');
  });

  it('survives corrupt or hostile stored data', () => {
    for (const bad of [
      '{',
      '[]',
      '{"horn":"Escape"}',
      '{"horn":"KeyW"}',
      '{"zzz":"KeyZ"}',
      '"x"',
    ]) {
      const s = mem();
      s.setItem('gta-kolkata:bindings', bad);
      const b = new Bindings(s);
      const codes = ACTIONS.map((a) => b.codeFor(a.id));
      expect(new Set(codes).size).toBe(codes.length);
      expect(b.codeFor('horn')).toBe('KeyH');
    }
  });

  it('reset and resetAll restore defaults and notify', () => {
    const b = new Bindings(mem());
    let n = 0;
    b.onChange(() => n++);
    b.set('horn', 'KeyZ');
    b.reset('horn');
    expect(b.isDefault('horn')).toBe(true);
    b.set('horn', 'KeyZ');
    b.set('eat', 'KeyM');
    b.resetAll();
    expect(b.overrides()).toEqual({});
    expect(n).toBe(5);
  });

  it('labels codes', () => {
    expect(codeLabel('KeyW')).toBe('W');
    expect(codeLabel('Digit1')).toBe('1');
    expect(codeLabel('Period')).toBe('.');
  });
});
