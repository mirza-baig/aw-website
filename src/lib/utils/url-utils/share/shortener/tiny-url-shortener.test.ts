import { afterEach, describe, expect, it, vi } from 'vitest';

import { TinyUrlShortener } from './tiny-url-shortener';

describe('lib > design-tool > share > shortener > tiny-url-shortener', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is named tinyurl', () => {
    expect(new TinyUrlShortener('test-key').name).toBe('tinyurl');
  });

  it('posts to the create endpoint with a bearer token and returns the short URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        '{"data":{"tiny_url":"https://tinyurl.com/abc123","url":"https://www.andersenwindows.com/x"},"code":0,"errors":[]}',
    });
    vi.stubGlobal('fetch', fetchMock);

    const shortener = new TinyUrlShortener('test-key', 'https://api.tinyurl.com/');
    const result = await shortener.shorten('https://www.andersenwindows.com/x');

    expect(result).toBe('https://tinyurl.com/abc123');

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://api.tinyurl.com/create');
    expect((init as RequestInit).method).toBe('POST');
    expect((init as RequestInit).headers).toMatchObject({
      Authorization: 'Bearer test-key',
    });
    expect((init as RequestInit).body).toBe(
      JSON.stringify({ url: 'https://www.andersenwindows.com/x', expires_at: null })
    );
  });

  it('sends an explicit null expires_at so the bulk plan default never applies', async () => {
    // Omitting `expires_at` is not the same as setting it to null: the bulk plan
    // stamps a finite expiration on links that leave the field out, which would
    // silently kill shared design-tool links once it passed.
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => '{"data":{"tiny_url":"https://tinyurl.com/abc123"},"code":0,"errors":[]}',
    });
    vi.stubGlobal('fetch', fetchMock);

    const shortener = new TinyUrlShortener('test-key', 'https://api.tinyurl.com');
    await shortener.shorten('https://www.andersenwindows.com/x');

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(String((init as RequestInit).body)) as Record<string, unknown>;

    expect(body).toHaveProperty('expires_at');
    expect(body.expires_at).toBeNull();
  });

  it('returns the short URL and never the long URL echoed back in data.url', async () => {
    // The spec puts the *long* URL in data.url, so a reader that accepted that
    // sibling would silently report an unshortened link as a successful shorten.
    const longUrl = 'https://www.andersenwindows.com/api/aw/design-tool/share?d=averylongtoken';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ data: { url: longUrl }, code: 0 }),
      })
    );

    const shortener = new TinyUrlShortener('test-key', 'https://api.tinyurl.com');

    await expect(shortener.shorten(longUrl)).rejects.toThrow(/data\.tiny_url missing/);
  });

  it('throws when the API answers 200 with a non-zero BaseResponse code', async () => {
    // code 1 = not authorized; the API still returns HTTP 200 for this.
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => '{"code":1,"errors":["Not authorized."]}',
      })
    );

    const shortener = new TinyUrlShortener('test-key', 'https://api.tinyurl.com');

    await expect(shortener.shorten('https://www.andersenwindows.com/x')).rejects.toThrow(
      /API code 1: Not authorized\./
    );
  });

  it('throws when the API key is not configured, without calling the vendor', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const shortener = new TinyUrlShortener('', 'https://api.tinyurl.com');

    await expect(shortener.shorten('https://www.andersenwindows.com/x')).rejects.toThrow(
      /AW_TINYURL_API_KEY/
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throws when the API reports a failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => '{"errors":["Invalid token."]}',
      })
    );

    const shortener = new TinyUrlShortener('test-key', 'https://api.tinyurl.com');

    await expect(shortener.shorten('https://www.andersenwindows.com/x')).rejects.toThrow(
      /status 401/
    );
  });

  it('throws when the response is not a usable JSON payload', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => '<html>ad interstitial</html>',
      })
    );

    const shortener = new TinyUrlShortener('test-key', 'https://api.tinyurl.com');

    await expect(shortener.shorten('https://www.andersenwindows.com/x')).rejects.toThrow(
      /no short URL \(response was not JSON\)/
    );
  });
});
