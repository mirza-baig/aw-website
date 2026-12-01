import { describe, expect, it } from 'vitest';

import { decodeSharePayloadParam, DESIGN_SHARE_TYPE_DT_V1 } from './share-payload';
import { buildDesignShareUrl, DESIGN_SHARE_PATH } from './share-url';

describe('lib > design-tool > share > share-url', () => {
  it('builds a share API URL on the design origin', () => {
    const shareUrl = buildDesignShareUrl(
      'https://www.andersenwindows.com/design-tool/window?widIn=36'
    );

    expect(shareUrl.startsWith(`https://www.andersenwindows.com${DESIGN_SHARE_PATH}?d=`)).toBe(
      true
    );
  });

  it('encodes the design URL as a DTv1 payload', () => {
    const designUrl = 'https://www.andersenwindows.com/design-tool/window?widIn=36&hgtIn=48';

    const shareUrl = buildDesignShareUrl(designUrl);
    const d = new URL(shareUrl).searchParams.get('d');

    expect(d).toBeTruthy();
    const payload = decodeSharePayloadParam(d as string);
    expect(payload.type).toBe(DESIGN_SHARE_TYPE_DT_V1);
    expect(payload.data.url).toBe(designUrl);
  });

  it('honors an explicit share origin', () => {
    const shareUrl = buildDesignShareUrl(
      'https://www.andersenwindows.com/design?x=1',
      'https://share.andersenwindows.com'
    );

    expect(shareUrl.startsWith(`https://share.andersenwindows.com${DESIGN_SHARE_PATH}?d=`)).toBe(
      true
    );
  });

  it('is stable for the same design URL', () => {
    const designUrl = 'https://www.andersenwindows.com/design?widIn=36';

    expect(buildDesignShareUrl(designUrl)).toBe(buildDesignShareUrl(designUrl));
  });
});
