import { describe, expect, it } from 'vitest';
import { parseHour } from '../../src/journey/when';
import { postcardFile, postcardScale, postcardUrl, postcardWords } from '../../src/overlay/postcard';

describe('the postcard (s66, T14)', () => {
  it('names the place and the hour', () => {
    expect(postcardWords({ rest: 2, hour: 3 })).toBe('Coast · The arch · Blue hour');
    expect(postcardFile({ rest: 2, hour: 3 })).toBe('coast-the-arch-blue-hour.jpg');
  });
  it('links to the same place and hour', () => {
    const url = new URL(postcardUrl('https://example.org/coast/', { rest: 3, hour: 5 }));
    expect(url.searchParams.get('rest')).toBe('3');
    expect(parseHour(url.searchParams.get('hour'))).toBe(5);
  });
  it('draws at full size, at most 1920 px wide', () => {
    expect(postcardScale(412, 2.55)).toBe(1);
    expect(postcardScale(1920, 1)).toBe(1);
    expect(postcardScale(1920, 1.5) * 1920 * 1.5).toBeCloseTo(1920);
  });
});
