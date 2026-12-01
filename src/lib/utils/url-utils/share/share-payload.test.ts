import { describe, expect, it } from 'vitest';

import {
  decodeSharePayloadParam,
  DESIGN_SHARE_TYPE_DT_V1,
  encodeSharePayload,
  MAX_SHARE_PARAM_LENGTH,
} from './share-payload';

describe('lib > design-tool > share > share-payload', () => {
  describe('encodeSharePayload / decodeSharePayloadParam', () => {
    it('round-trips a DTv1 payload', () => {
      const payload = {
        type: DESIGN_SHARE_TYPE_DT_V1,
        data: { url: 'https://www.andersenwindows.com/design-tool/window?widIn=36' },
      } as const;

      const encoded = encodeSharePayload(payload);
      const decoded = decodeSharePayloadParam(encoded);

      expect(decoded.type).toBe(DESIGN_SHARE_TYPE_DT_V1);
      expect(decoded.data.url).toBe(payload.data.url);
    });

    it('produces URL-safe base64 without padding', () => {
      const encoded = encodeSharePayload({
        type: DESIGN_SHARE_TYPE_DT_V1,
        data: { url: 'https://www.andersenwindows.com/a?b=1&c=+/?' },
      });

      expect(encoded).not.toMatch(/[+/=]/);
    });

    it('accepts standard base64 with padding and +//', () => {
      const json = JSON.stringify({
        type: DESIGN_SHARE_TYPE_DT_V1,
        data: { url: 'https://www.andersenwindows.com/x?y=1' },
      });
      const standard = btoa(json);

      const decoded = decodeSharePayloadParam(standard);
      expect(decoded.data.url).toBe('https://www.andersenwindows.com/x?y=1');
    });

    it('preserves forward-friendly extra data fields', () => {
      const payload = {
        type: DESIGN_SHARE_TYPE_DT_V1,
        data: { url: 'https://www.andersenwindows.com/', productId: '42', v: 2 },
      } as const;

      const decoded = decodeSharePayloadParam(encodeSharePayload(payload));
      expect(decoded.data.productId).toBe('42');
      expect(decoded.data.v).toBe(2);
    });
  });

  describe('decodeSharePayloadParam validation', () => {
    it('rejects an empty value', () => {
      expect(() => decodeSharePayloadParam('')).toThrow(/missing or too long/i);
    });

    it('rejects values longer than the max length', () => {
      expect(() => decodeSharePayloadParam('a'.repeat(MAX_SHARE_PARAM_LENGTH + 1))).toThrow(
        /missing or too long/i
      );
    });

    it('rejects non-base64 input', () => {
      expect(() => decodeSharePayloadParam('not base64!!!')).toThrow(/not valid base64/i);
    });

    it('rejects base64 that is not JSON', () => {
      const encoded = btoa('plain text');
      expect(() => decodeSharePayloadParam(encoded)).toThrow(/not valid JSON/i);
    });

    it('rejects JSON that is not an object', () => {
      const encoded = btoa('"just a string"');
      expect(() => decodeSharePayloadParam(encoded)).toThrow(/must be an object/i);
    });

    it('rejects an unsupported type', () => {
      const encoded = btoa(JSON.stringify({ type: 'DTv0', data: { url: 'https://x.test' } }));
      expect(() => decodeSharePayloadParam(encoded)).toThrow(/Unsupported share payload type/i);
    });

    it('rejects a payload without data', () => {
      const encoded = btoa(JSON.stringify({ type: DESIGN_SHARE_TYPE_DT_V1 }));
      expect(() => decodeSharePayloadParam(encoded)).toThrow(/must include a url/i);
    });

    it('rejects data without a url', () => {
      const encoded = btoa(JSON.stringify({ type: DESIGN_SHARE_TYPE_DT_V1, data: {} }));
      expect(() => decodeSharePayloadParam(encoded)).toThrow(/must include a url/i);
    });

    it('rejects a relative url', () => {
      const encoded = btoa(
        JSON.stringify({ type: DESIGN_SHARE_TYPE_DT_V1, data: { url: '/design-tool' } })
      );
      expect(() => decodeSharePayloadParam(encoded)).toThrow(/must be absolute/i);
    });

    it('normalizes the url via URL parsing', () => {
      const encoded = btoa(
        JSON.stringify({
          type: DESIGN_SHARE_TYPE_DT_V1,
          data: { url: 'https://WWW.AndersenWindows.COM:443/design//tool' },
        })
      );

      const decoded = decodeSharePayloadParam(encoded);
      expect(decoded.data.url).toBe('https://www.andersenwindows.com/design//tool');
    });
  });
});
