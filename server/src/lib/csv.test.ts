import { describe, expect, it } from 'vitest';
import { parseCsv } from './csv.js';

describe('parseCsv', () => {
  it('reads headers, quotes and Windows line endings', () => {
    const rows = parseCsv('name,pricePerMetre\r\n"Honey linen, wide",480\r\n"Say ""hi""",5\r\n\r\n');
    expect(rows).toEqual([{ name: 'Honey linen, wide', pricePerMetre: '480' }, { name: 'Say "hi"', pricePerMetre: '5' }]);
  });
});
