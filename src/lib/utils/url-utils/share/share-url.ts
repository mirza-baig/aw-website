/**
 * Builds shareable Design Tool URLs.
 *
 * A share URL points at the share endpoint (`/api/aw/design-tool/share`) with
 * the design encoded as a versioned base64url `d` payload. It is computed
 * locally, so no vendor call is needed to produce a shareable link; a
 * shortener can wrap it later without affecting consumers.
 */

import { DESIGN_SHARE_TYPE_DT_V1, encodeSharePayload } from './share-payload';

/** API path of the share endpoint. */
export const DESIGN_SHARE_PATH = '/api/aw/design-tool/share';

/**
 * Builds the share API URL for an absolute design tool URL.
 *
 * @param designUrl Absolute URL of the current design (e.g. location.href).
 * @param origin Origin to host the share endpoint on; defaults to the design URL's origin.
 */
export function buildDesignShareUrl(designUrl: string, origin?: string): string {
  const url = new URL(designUrl);
  const shareOrigin = origin ? new URL(origin).origin : url.origin;

  const d = encodeSharePayload({
    type: DESIGN_SHARE_TYPE_DT_V1,
    data: { url: url.href },
  });

  return `${shareOrigin}${DESIGN_SHARE_PATH}?d=${d}`;
}
