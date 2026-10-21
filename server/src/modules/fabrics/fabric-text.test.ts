import { describe, expect, it } from 'vitest';
import { templateDescription } from './fabric-text.js';

describe('template description', () => {
  it('writes all three languages', () => {
    const d = templateDescription({ name: 'Honey linen', type: 'linen_look', lightControl: 'filtering', quality: 'standard' });
    expect(d.en).toContain('linen look');
    expect(d.gu).toContain('Honey linen');
    expect(d.hi).toContain('Honey linen');
  });
});
