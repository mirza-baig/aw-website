import type { Debugger } from 'debug';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getLinkShortener, LinkShortener } from './link-shortener';

const logger = vi.fn() as unknown as Debugger;

describe('lib > design-tool > share > shortener > link-shortener', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe('getLinkShortener', () => {
    // aw.config reads process.env at module load, so each case stubs the env
    // and re-imports the module under test.
    it('uses the official TinyURL shortener when the provider is not set', async () => {
      vi.resetModules();
      vi.stubEnv('AW_LINK_SHORTENER_PROVIDER', undefined);

      const { getLinkShortener: freshGet } = await import('./link-shortener');
      const shortener = freshGet(logger);

      expect(shortener.name).toBe('tinyurl');
    });

    it('falls back to passthrough when the provider is unset', async () => {
      // Explicitly clear the server-side provider var so the default holds
      // regardless of the developer's local .env files.
      vi.resetModules();
      vi.stubEnv('AW_LINK_SHORTENER_PROVIDER', '');

      const { getLinkShortener: freshGet } = await import('./link-shortener');
      const shortener = freshGet(logger);

      expect(shortener.name).toBe('passthrough');
      expect(await shortener.shorten('https://example.com')).toBe('https://example.com');
    });

    it('returns the legacy TinyURL shortener when configured', async () => {
      vi.resetModules();
      vi.stubEnv('AW_LINK_SHORTENER_PROVIDER', 'legacy-tinyurl');

      const { getLinkShortener: freshGet } = await import('./link-shortener');
      const shortener = freshGet(logger);

      expect(shortener.name).toBe('legacy-tinyurl');
    });

    it('returns the official TinyURL shortener when configured', async () => {
      vi.resetModules();
      vi.stubEnv('AW_LINK_SHORTENER_PROVIDER', 'tinyurl');

      const { getLinkShortener: freshGet } = await import('./link-shortener');
      const shortener = freshGet(logger);

      expect(shortener.name).toBe('tinyurl');
    });

    it('falls back to passthrough for an unknown provider', async () => {
      vi.resetModules();
      vi.stubEnv('AW_LINK_SHORTENER_PROVIDER', 'not-a-vendor');

      const { getLinkShortener: freshGet } = await import('./link-shortener');
      const shortener = freshGet(logger);

      expect(shortener.name).toBe('passthrough');
      expect(logger).toHaveBeenCalledWith(
        'unknown link shortener provider "%s", using passthrough',
        'not-a-vendor'
      );
    });

    it('returns a LinkShortener implementation', () => {
      const shortener: LinkShortener = getLinkShortener();
      expect(typeof shortener.shorten).toBe('function');
    });
  });
});
