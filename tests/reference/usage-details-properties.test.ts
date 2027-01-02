import { describe, expect, it } from 'vitest';
import { assertReferenceProperty, exactCases, safeCases, verifyUsageReplay } from './usage-details-properties.ts';

describe('independent deterministic native DTO property corpus', () => {
  it('checks the Ajv safe-number subset against an independent optionality oracle', async () => {
    await assertReferenceProperty();
    const cases=await safeCases();
    expect(cases).toHaveLength(74);
    expect(cases.some(c=>c.accepted)).toBe(true);
    expect(cases.some(c=>!c.accepted)).toBe(true);
  });
  it('covers exact u64 boundaries without using the JS Number type', async () => {
    const cases=await exactCases();
    expect(cases).toHaveLength(31);
    expect(cases.map(c=>c.count)).toContain('9007199254740993');
    expect(cases.map(c=>c.count)).toContain('18446744073709551615');
    for(const c of cases) {
      expect(c.canonical).toContain(`"cached_tokens":${c.count}`);
      expect(c.modified).toContain('"cached_tokens":0');
      expect(c.modified).toContain(`"future":${c.count}.000e+2,"future":null`);
    }
  });
  it('keeps the generated Blood corpus reproducible', async () => {
    expect(await verifyUsageReplay()).toBe(true);
  });
});
