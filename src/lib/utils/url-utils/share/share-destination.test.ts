import { describe, expect, it } from 'vitest';

import { isAllowedDestinationHost, resolveDesignShareDestination } from './share-destination';
import { DESIGN_SHARE_TYPE_DT_V1, type DesignSharePayloadV1 } from './share-payload';

const dtv1 = (url: string): DesignSharePayloadV1 => ({
  type: DESIGN_SHARE_TYPE_DT_V1,
  data: { url },
});

describe('lib > design-tool > share > share-destination', () => {
  describe('isAllowedDestinationHost', () => {
    it('allows andersenwindows.com and its subdomains', () => {
      expect(isAllowedDestinationHost('andersenwindows.com', true)).toBe(true);
      expect(isAllowedDestinationHost('www.andersenwindows.com', true)).toBe(true);
      expect(isAllowedDestinationHost('staging.andersenwindows.com', true)).toBe(true);
    });

    it('rejects lookalike or unrelated hosts', () => {
      expect(isAllowedDestinationHost('evil-andersenwindows.com', true)).toBe(false);
      expect(isAllowedDestinationHost('andersenwindows.com.evil.test', true)).toBe(false);
      expect(isAllowedDestinationHost('evil.test', true)).toBe(false);
    });

    it('allows localhost only outside production', () => {
      expect(isAllowedDestinationHost('localhost', false)).toBe(true);
      expect(isAllowedDestinationHost('localhost', true)).toBe(false);
      expect(isAllowedDestinationHost('127.0.0.1', false)).toBe(true);
      expect(isAllowedDestinationHost('127.0.0.1', true)).toBe(false);
    });
  });

  describe('resolveDesignShareDestination (DTv1)', () => {
    it('resolves an https andersenwindows.com design URL', () => {
      const destination = resolveDesignShareDestination(
        dtv1('https://www.andersenwindows.com/design-tool/window?widIn=36'),
        { isProduction: true }
      );

      expect(destination.href).toBe('https://www.andersenwindows.com/design-tool/window?widIn=36');
    });

    it('rejects non-https destinations in production', () => {
      expect(() =>
        resolveDesignShareDestination(dtv1('http://www.andersenwindows.com/design'), {
          isProduction: true,
        })
      ).toThrow(/must use https/i);
    });

    it('rejects hosts outside the allowlist (open-redirect guard)', () => {
      expect(() =>
        resolveDesignShareDestination(dtv1('https://gaming-site.example/bundle'), {
          isProduction: true,
        })
      ).toThrow(/host is not allowed/i);
    });

    it('allows http localhost in development', () => {
      const destination = resolveDesignShareDestination(
        dtv1('http://localhost:3000/design-tool/window'),
        { isProduction: false }
      );

      expect(destination.hostname).toBe('localhost');
    });

    it('rejects unknown payload types', () => {
      const payload = { type: 'DTv9', data: { url: 'https://www.andersenwindows.com/' } };
      expect(() =>
        resolveDesignShareDestination(payload as DesignSharePayloadV1, { isProduction: true })
      ).toThrow(/Unsupported share payload type/i);
    });

    it('rejects a host hidden behind userinfo (allowlist string as credentials)', () => {
      // The allowlisted name parses as the username; the real host is the
      // attacker's, so the open-redirect guard must reject it.
      expect(() =>
        resolveDesignShareDestination(
          dtv1('https://www.andersenwindows.com@evil.test/design-tool/window'),
          { isProduction: true }
        )
      ).toThrow(/host is not allowed/i);
    });
  });
});
