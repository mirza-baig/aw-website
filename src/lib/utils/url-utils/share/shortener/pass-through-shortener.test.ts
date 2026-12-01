import { describe, expect, it } from 'vitest';

import { PassThroughShortener } from './pass-through-shortener';

describe('lib > design-tool > share > shortener > pass-through-shortener', () => {
  it('returns the input URL unchanged', async () => {
    const shortener = new PassThroughShortener();

    const result = await shortener.shorten('https://www.andersenwindows.com/x?d=abc');

    expect(result).toBe('https://www.andersenwindows.com/x?d=abc');
  });

  it('is named passthrough', () => {
    expect(new PassThroughShortener().name).toBe('passthrough');
  });
});
