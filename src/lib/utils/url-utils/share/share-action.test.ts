import type { Debugger } from 'debug';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDesignToolShareHandler, designToolShareSchema } from './share-action';
import { DESIGN_SHARE_TYPE_DT_V1, encodeSharePayload } from './share-payload';

const logger = vi.fn() as unknown as Debugger;

const validDesignUrl = 'https://www.andersenwindows.com/design-tool/window?widIn=36&hgtIn=48';

const encode = (url: string) =>
  encodeSharePayload({ type: DESIGN_SHARE_TYPE_DT_V1, data: { url } });

describe('lib > design-tool > share > share-action', () => {
  describe('schema', () => {
    it('requires the d parameter', async () => {
      expect(await designToolShareSchema.isValid({})).toBe(false);
      expect(await designToolShareSchema.isValid({ d: '' })).toBe(false);
    });

    it('accepts a d parameter', async () => {
      expect(await designToolShareSchema.isValid({ d: 'anything' })).toBe(true);
    });
  });

  describe('handler', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('redirects to the design URL for a valid DTv1 payload', async () => {
      const handler = createDesignToolShareHandler(logger);

      const response = await handler({ d: encode(validDesignUrl) });

      expect(response.status).toBe(302);
      expect(response.headers.get('location')).toBe(validDesignUrl);
    });

    it('logs the click for usage tracking', async () => {
      const handler = createDesignToolShareHandler(logger);

      await handler({ d: encode(validDesignUrl) });

      expect(logger).toHaveBeenCalledWith('redirecting share click to: %s', validDesignUrl);
    });

    it('returns 400 problem details for a malformed payload', async () => {
      const handler = createDesignToolShareHandler(logger);

      const response = await handler({ d: 'not-base64!!!' });

      expect(response.status).toBe(400);
      expect(response.headers.get('content-type')).toContain('application/problem+json');

      const body = await response.json();
      expect(body.title).toBe('Invalid share link');
    });

    it('returns 400 for a payload with a disallowed destination host', async () => {
      const handler = createDesignToolShareHandler(logger);

      const response = await handler({ d: encode('https://gaming-site.example/bundle') });

      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body.detail).toMatch(/host is not allowed/i);
    });

    it('rejects http destinations when running in production', async () => {
      vi.resetModules();
      vi.stubEnv('NODE_ENV', 'production');

      const { createDesignToolShareHandler: prodHandler } = await import('./share-action');
      const handler = prodHandler(logger);

      const response = await handler({ d: encode('http://www.andersenwindows.com/design') });

      expect(response.status).toBe(400);
      vi.unstubAllEnvs();
    });
  });
});
