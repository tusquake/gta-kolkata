import { describe, expect, it } from 'vitest';
import { FALLBACK_PLACE, TIME_WORDS, pickCaption, timeOfDayWord } from './postcardCaption';

const victoria = { bengali: 'ভিক্টোরিয়া মেমোরিয়াল', english: 'Victoria Memorial' };

describe('timeOfDayWord', () => {
  it('maps hours to parts of the day', () => {
    expect(timeOfDayWord(5).bengali).toBe('ভোর');
    expect(timeOfDayWord(9).english).toBe('Morning');
    expect(timeOfDayWord(12).bengali).toBe('দুপুর');
    expect(timeOfDayWord(16).bengali).toBe('বিকেল');
    expect(timeOfDayWord(18).bengali).toBe('সন্ধ্যা');
    expect(timeOfDayWord(22).bengali).toBe('রাত');
    expect(timeOfDayWord(2).english).toBe('Night');
  });

  it('wraps and survives bad numbers', () => {
    expect(timeOfDayWord(30).bengali).toBe(timeOfDayWord(6).bengali);
    expect(timeOfDayWord(-2).english).toBe('Night');
    expect(timeOfDayWord(Number.NaN).bengali).toBe('দুপুর');
  });

  it('boundaries are half-open and cover 4..19.5 without gaps', () => {
    for (let i = 1; i < TIME_WORDS.length; i++)
      expect(TIME_WORDS[i]!.from).toBe(TIME_WORDS[i - 1]!.to);
    expect(timeOfDayWord(17.5).bengali).toBe('সন্ধ্যা');
    expect(timeOfDayWord(19.5).bengali).toBe('রাত');
  });
});

describe('pickCaption', () => {
  it('uses the landmark and the evening word', () => {
    const c = pickCaption({ hour: 18, landmark: victoria });
    expect(c.mixed).toBe('Victoria Memorial · সন্ধ্যা');
    expect(c.english).toBe('Victoria Memorial · Evening');
    expect(c.bengali).toBe('ভিক্টোরিয়া মেমোরিয়াল · সন্ধ্যা');
  });

  it('prefers landmark, then pandal, then place, then Kolkata', () => {
    const pandal = { bengali: 'আলোর পাড়া', english: 'Alor Para' };
    const place = { bengali: 'পার্ক স্ট্রিট', english: 'Park Street' };
    expect(pickCaption({ hour: 10, landmark: victoria, pandal, place }).english).toContain(
      'Victoria',
    );
    expect(pickCaption({ hour: 10, pandal, place }).english).toContain('Alor Para');
    expect(pickCaption({ hour: 10, place }).english).toContain('Park Street');
    expect(pickCaption({ hour: 10 }).bengali).toContain(FALLBACK_PLACE.bengali);
    expect(pickCaption({ hour: 10, landmark: null }).english).toBe('Kolkata · Morning');
  });
});
