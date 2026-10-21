import { describe, expect, it } from 'vitest';
import { fallbackLeadSummary, fallbackReply } from './lead-text.js';

describe('fallback lead text', () => {
  it('a booked visit is a high chance', () => {
    const s = fallbackLeadSummary({ name: 'Meera Shah', source: 'website', status: 'visit_booked', estimate: 12340, hasVisit: true });
    expect(s.chance).toBe('high');
    expect(s.text).toContain('₹12,340');
    expect(s.nextStep).toBe('Confirm visit time');
  });
  it('a walk-in with no estimate is low', () => {
    expect(fallbackLeadSummary({ name: 'Pooja', source: 'walk_in', status: 'new' }).chance).toBe('low');
  });
  it('reply uses the first name in Gujarati', () => {
    expect(fallbackReply('Meera Shah', 'gu', 'book_visit')).toMatch(/^નમસ્તે Meera,/);
  });
});
