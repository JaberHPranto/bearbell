import { describe, expect, it } from 'vitest';
import { cleanSetup, effectiveSetup, SETUP_ITEMS_MAX, SETUP_TEXT_MAX } from './setups';

describe('cleanSetup', () => {
  it('trims, drops rows without a label, keeps rows without a value', () => {
    expect(
      cleanSetup([
        { label: ' Seat ', value: ' 4 ' },
        { label: '  ', value: 'orphan' },
        { label: 'Pin', value: '' },
      ]),
    ).toEqual([
      { label: 'Seat', value: '4' },
      { label: 'Pin', value: '' },
    ]);
  });

  it('caps the row count and text length', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ label: `L${i}`, value: 'x'.repeat(50) }));
    const cleaned = cleanSetup(many);
    expect(cleaned).toHaveLength(SETUP_ITEMS_MAX);
    expect(cleaned[0]?.value).toHaveLength(SETUP_TEXT_MAX);
  });
});

describe('effectiveSetup', () => {
  const saved = [{ label: 'Seat', value: '4' }];
  const today = [{ label: 'Seat', value: '6' }];
  it("prefers today's, falls back to saved, then nothing", () => {
    expect(effectiveSetup(today, saved)).toEqual(today);
    expect(effectiveSetup(null, saved)).toEqual(saved);
    expect(effectiveSetup(null, undefined)).toEqual([]);
  });
});
