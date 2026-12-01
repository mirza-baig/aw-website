import { afterEach, describe, expect, it, vi } from 'vitest';

import { LegacyTinyUrlShortener } from './legacy-tiny-url-shortener';

describe('lib > design-tool > share > shortener > legacy-tiny-url-shortener', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is named legacy-tinyurl', () => {
    expect(new LegacyTinyUrlShortener().name).toBe('legacy-tinyurl');
  });

  it('calls the TinyURL api-create endpoint and returns the short URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => 'https://tinyurl.com/abc123',
    });
    vi.stubGlobal('fetch', fetchMock);

    const shortener = new LegacyTinyUrlShortener();
    const result = await shortener.shorten('https://www.andersenwindows.com/x');

    expect(result).toBe('https://tinyurl.com/abc123');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('tinyurl.com/api-create.php');
  });

  it('throws when TinyURL returns an unexpected response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, text: async () => '<html>ad interstitial</html>' })
    );

    const shortener = new LegacyTinyUrlShortener();

    await expect(shortener.shorten('https://www.andersenwindows.com/x')).rejects.toThrow();
  });
});
