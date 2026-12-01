import { runInNewContext } from 'node:vm';

import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { pushToDataLayer } from './data-layer';
import { GoogleTagManagerScript } from './GoogleTagManagerScript';

afterEach(() => {
  cleanup();
  document.querySelectorAll('script[id^="gtm-"]').forEach((script) => script.remove());
  delete window.dataLayer;
});

it('preserves queued events, loads the preview container, and does not reload it on remount', () => {
  const earlyEvent = { event: 'aw.page_view', pageType: 'home' };
  pushToDataLayer(earlyEvent);

  const component = <GoogleTagManagerScript gtmId="GTM-TEST" auth="a+b" preview="env-42" />;
  const { unmount } = render(component);

  const [bootstrap, container] = document.querySelectorAll<HTMLScriptElement>(
    'body script[id^="gtm-"][data-nscript="afterInteractive"]'
  );
  expect(bootstrap.id).toBe('gtm-init');
  const url = new URL(container.src);
  expect(url.origin + url.pathname).toBe('https://www.googletagmanager.com/gtm.js');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    id: 'GTM-TEST',
    gtm_auth: 'a+b',
    gtm_preview: 'env-42',
    gtm_cookies_win: 'x',
  });
  const browser = { dataLayer: [earlyEvent] };
  runInNewContext(bootstrap.textContent ?? '', { window: browser });
  expect(browser.dataLayer).toEqual([
    earlyEvent,
    { event: 'gtm.js', 'gtm.start': expect.any(Number) },
  ]);

  unmount();
  render(component);

  expect(document.querySelectorAll('#gtm-init')).toHaveLength(1);
  expect(document.querySelectorAll('#gtm-script')).toHaveLength(1);
  expect(window.dataLayer).toContain(earlyEvent);
});
