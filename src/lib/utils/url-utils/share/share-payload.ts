/**
 * Shareable Design Tool URL payload.
 *
 * A shareable design URL is an API URL (`/api/aw/design-tool/share?d=<value>`)
 * whose `d` parameter is a base64url-encoded JSON envelope:
 *
 *   { type: 'DTv1', data: { url: '<absolute design tool url>' } }
 *
 * Versioning the envelope (rather than the URL shape) lets us change how a
 * payload resolves to a destination per `type` without breaking links that
 * were already shared.
 */

/** Payload version understood by the share endpoint. */
export const DESIGN_SHARE_TYPE_DT_V1 = 'DTv1';

/** Maximum accepted length of the encoded `d` parameter. */
export const MAX_SHARE_PARAM_LENGTH = 4096;

/** DTv1 share payload: carries the absolute design tool URL to redirect to. */
export type DesignSharePayloadV1 = {
  type: typeof DESIGN_SHARE_TYPE_DT_V1;
  data: {
    /** Absolute URL of the design to send the visitor to. */
    url: string;
    /** Forward-friendly extension fields (ignored by the DTv1 resolver). */
    [key: string]: unknown;
  };
};

function jsonToBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCodePoint(byte);
  }
  // base64 padding is at most two trailing '=', so the quantifier is bounded to
  // avoid super-linear backtracking (SonarQube typescript:S5852).
  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/={1,2}$/, '');
}

function base64UrlToJson(base64url: string): string {
  const normalized = base64url.replaceAll('-', '+').replaceAll('_', '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** Encodes a share payload as a URL-safe `d` parameter value. */
export function encodeSharePayload(payload: DesignSharePayloadV1): string {
  return jsonToBase64Url(JSON.stringify(payload));
}

/**
 * Decodes and validates the `d` query parameter.
 *
 * @throws Error when the value is empty, oversized, not base64url JSON, or
 * not a supported payload envelope.
 */
export function decodeSharePayloadParam(d: string): DesignSharePayloadV1 {
  if (!d || d.length > MAX_SHARE_PARAM_LENGTH) {
    throw new Error('Share parameter is missing or too long.');
  }

  let json: string;
  try {
    json = base64UrlToJson(d);
  } catch {
    throw new Error('Share parameter is not valid base64.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Share payload is not valid JSON.');
  }

  return assertDesignSharePayload(parsed);
}

function assertDesignSharePayload(value: unknown): DesignSharePayloadV1 {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Share payload must be an object.');
  }

  const { type, data } = value as { type?: unknown; data?: unknown };

  if (type !== DESIGN_SHARE_TYPE_DT_V1) {
    throw new Error(`Unsupported share payload type: ${String(type)}.`);
  }

  if (
    typeof data !== 'object' ||
    data === null ||
    typeof (data as DesignSharePayloadV1['data']).url !== 'string' ||
    (data as DesignSharePayloadV1['data']).url.length === 0
  ) {
    throw new Error('Share payload data must include a url.');
  }

  const { url } = data as DesignSharePayloadV1['data'];

  try {
    // Normalize to an absolute, parsed URL so downstream code can trust it.
    return { type: DESIGN_SHARE_TYPE_DT_V1, data: { ...data, url: new URL(url).href } };
  } catch {
    throw new Error('Share payload url must be absolute.');
  }
}
