import { describe, expect, it } from 'vitest';
import { fallbackStylist } from './stylist.js';
import { parseJsonReply } from './claude.js';

const cat = [
  { slug: 'ivory-sheer', category: 'sheer', lightControl: 'sheer' },
  { slug: 'honey-linen', category: 'curtain', lightControl: 'filtering' },
  { slug: 'graphite-dimout', category: 'curtain', lightControl: 'dimout' },
  { slug: 'rose-blackout', category: 'curtain', lightControl: 'blackout' },
];

describe('fallback stylist', () => {
  it('hot room → dim-out / blackout', () => {
    expect(fallbackStylist('My room is very hot after 3 pm', cat).suggestions).toEqual(['graphite-dimout', 'rose-blackout']);
  });
  it('wants light → sheer first', () => {
    expect(fallbackStylist('I want it bright and airy', cat).suggestions[0]).toBe('ivory-sheer');
  });
});

describe('parseJsonReply', () => {
  it('reads JSON wrapped in text', () => {
    expect(parseJsonReply<{ a: number }>('Sure! {"a": 1} hope that helps')).toEqual({ a: 1 });
  });
  it('returns null on junk', () => {
    expect(parseJsonReply('no json here')).toBeNull();
  });
});
