import type { Debugger } from 'debug';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  assertShareApiUrl,
  createDesignToolShortenHandler,
  designToolShortenSchema,
} from './shorten-action';

const logger = vi.fn() as unknown as Debugger;

const shareUrl = 'https://www.andersenwindows.com/api/aw/design-tool/share?d=eyJ0eXBlIjoiRFR2MSJ9';

describe('lib > design-tool > share > shorten > shorten-action', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe('schema', () => {
    it('requires the url field', async () => {
      expect(await designToolShortenSchema.isValid({})).toBe(false);
      expect(await designToolShortenSchema.isValid({ url: '' })).toBe(false);
    });

    it('rejects oversized urls', async () => {
      expect(await designToolShortenSchema.isValid({ url: 'x'.repeat(5000) })).toBe(false);
    });

    it('accepts a url', async () => {
      expect(await designToolShortenSchema.isValid({ url: shareUrl })).toBe(true);
    });
  });

  describe('assertShareApiUrl', () => {
    it('accepts a share API URL on an allowed host', () => {
      expect(() => assertShareApiUrl(shareUrl)).not.toThrow();
    });

    it('rejects urls on foreign hosts', () => {
      expect(() =>
        assertShareApiUrl('https://evil.example.com/api/aw/design-tool/share?d=x')
      ).toThrow(/host is not allowed/i);
    });

    it('rejects non-share paths on allowed hosts', () => {
      expect(() => assertShareApiUrl('https://www.andersenwindows.com/windows')).toThrow(
        /must be a design share URL/i
      );
    });

    it('rejects relative urls', () => {
      expect(() => assertShareApiUrl('/api/aw/design-tool/share?d=x')).toThrow(/absolute/i);
    });

    it('rejects http in production but allows it for local dev outside production', () => {
      expect(() =>
        assertShareApiUrl('http://localhost:3000/api/aw/design-tool/share?d=x', true)
      ).toThrow(/host is not allowed/i);
      expect(() =>
        assertShareApiUrl('http://localhost:3000/api/aw/design-tool/share?d=x', false)
      ).not.toThrow();
    });

    it('rejects lookalike hosts that merely contain an allowed suffix', () => {
      // Classic allowlist bypasses: a host ending in the victim string with no
      // dot boundary, or nesting the victim under an attacker domain. The
      // suffix match must require a dot boundary, not a substring.
      expect(() =>
        assertShareApiUrl('https://evilandersenwindows.com/api/aw/design-tool/share?d=x', true)
      ).toThrow(/host is not allowed/i);
      expect(() =>
        assertShareApiUrl(
          'https://andersenwindows.com.evil.test/api/aw/design-tool/share?d=x',
          true
        )
      ).toThrow(/host is not allowed/i);
    });

    it('rejects non-http(s) URL schemes', () => {
      // Scheme confusion: these parse as absolute URLs but must never be
      // shortenable or redirectable.
      expect(() => assertShareApiUrl('javascript:alert(1)', true)).toThrow(/host is not allowed/i);
      expect(() => assertShareApiUrl('data:text/html;base64,PHNjcmlwdD4=', true)).toThrow(
        /host is not allowed/i
      );
      expect(() => assertShareApiUrl('file:///etc/passwd', true)).toThrow(/host is not allowed/i);
    });

    it('rejects a host hidden behind userinfo (allowlist string as credentials)', () => {
      // The allowlisted name is the username; the real host is the attacker's.
      expect(() =>
        assertShareApiUrl(
          'https://www.andersenwindows.com@evil.test/api/aw/design-tool/share?d=x',
          true
        )
      ).toThrow(/host is not allowed/i);
    });

    it('rejects a share path with a trailing slash or an extra segment', () => {
      expect(() =>
        assertShareApiUrl('https://www.andersenwindows.com/api/aw/design-tool/share/', true)
      ).toThrow(/must be a design share URL/i);
      expect(() =>
        assertShareApiUrl('https://www.andersenwindows.com/api/aw/design-tool/share/extra', true)
      ).toThrow(/must be a design share URL/i);
    });
  });

  describe('handler', () => {
    it('returns the share URL unchanged when the provider is unset', async () => {
      vi.resetModules();
      vi.stubEnv('AW_LINK_SHORTENER_PROVIDER', '');

      const { createDesignToolShortenHandler: freshCreate } = await import('./shorten-action');
      const handler = freshCreate(logger);

      const response = await handler({ url: shareUrl });

      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.shortenedUrl).toBe(shareUrl);
      expect(body.provider).toBe('passthrough');
    });

    it('returns 400 problem details for a foreign host', async () => {
      const handler = createDesignToolShortenHandler(logger);

      const response = await handler({ url: 'https://evil.example.com/api/aw/design-tool/share' });

      expect(response.status).toBe(400);
      expect(response.headers.get('content-type')).toContain('application/problem+json');
    });

    it('returns 502 when the shortener vendor fails', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('vendor down')));
      vi.resetModules();
      vi.stubEnv('AW_LINK_SHORTENER_PROVIDER', 'legacy-tinyurl');

      const { createDesignToolShortenHandler: freshCreate } = await import('./shorten-action');
      const handler = freshCreate(logger);

      const response = await handler({ url: shareUrl });

      expect(response.status).toBe(502);
    });
  });
});
