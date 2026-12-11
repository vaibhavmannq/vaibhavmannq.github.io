import { describe, expect, it } from 'vitest';
import { HOUR_SENTENCES, HOUR_WORDS, hourSentence, hourText, REST_PLACES } from '../../src/journey/scenes';
import { STOP_IDS } from '../../src/journey/types';

// s64 (Stage 3 §4.9): the words the hour bar reads out
describe('the hour in words', () => {
  it('has a word and a sentence for every hour, a place for every rest', () => {
    expect(HOUR_WORDS.length).toBe(STOP_IDS.length);
    expect(HOUR_SENTENCES.length).toBe(STOP_IDS.length);
    expect(REST_PLACES.length).toBe(5);
  });
  it('reads a named hour and the place, or the two hours between', () => {
    expect(hourText(3, 4)).toBe('Night at the falls');
    expect(hourText(3, 4.02)).toBe('Night at the falls');
    expect(hourText(3, 4.5)).toBe('Between night and deep midnight at the falls');
  });
  it('adds what the place shows at that hour', () => {
    expect(hourSentence(3, 4)).toBe(
      'Stars, the moon, and the aurora. Lanterns float on the lagoon; each opens a project. Fireflies over the water.',
    );
    expect(hourSentence(0, 0)).toBe('The sun is low and warm over the sea.');
    expect(hourSentence(1, 2)).toContain('Lanterns light up');
  });
});
