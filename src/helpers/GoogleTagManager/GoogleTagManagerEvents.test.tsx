import { Page } from '@sitecore-content-sdk/nextjs';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { WebsiteStaticState } from 'lib/website/website-state';
import { afterEach, expect, it } from 'vitest';
import { mock } from 'vitest-mock-extended';

import { GoogleTagManagerEvents } from './GoogleTagManagerEvents';

function createPage(itemPath: string, title: string): Page {
  return mock<Page>({
    layout: {
      sitecore: {
        context: { itemPath },
        route: {
          name: title,
          placeholders: {},
          fields: { breadcrumbTitle: { value: title } },
        },
      },
    },
  });
}

const websiteStaticState = mock<WebsiteStaticState>({
  theme: 'aw',
  siteInfo: { name: 'AndersenWindows', hostName: 'example.com', language: 'en' },
});

afterEach(() => {
  cleanup();
  delete window.dataLayer;
});

it('uses the supplied page and site state for page views, including on navigation', () => {
  const { rerender } = render(
    <GoogleTagManagerEvents
      page={createPage('/Products/Windows', 'Windows')}
      websiteStaticState={websiteStaticState}
    />
  );

  expect(window.dataLayer).toEqual([
    expect.objectContaining({
      event: 'aw.page_view',
      product: 'Windows',
      pageInformation: expect.objectContaining({
        page_level_1: 'products',
        page_level_2: 'windows',
      }),
      siteInformation: { brand: 'AndersenWindows' },
    }),
  ]);

  rerender(
    <GoogleTagManagerEvents
      page={createPage('/Products/Doors', 'Doors')}
      websiteStaticState={websiteStaticState}
    />
  );
  expect(window.dataLayer).toHaveLength(2);
  expect(window.dataLayer?.[1]).toEqual(
    expect.objectContaining({ event: 'aw.page_view', product: 'Doors' })
  );

  rerender(
    <GoogleTagManagerEvents
      page={createPage('/Products/Doors', 'Doors')}
      websiteStaticState={{ ...websiteStaticState, theme: 'rba' }}
    />
  );
  expect(window.dataLayer).toHaveLength(2);
});

it('tracks authored clicks and removes its listener on unmount', () => {
  const { unmount } = render(
    <GoogleTagManagerEvents
      page={createPage('/', 'Home')}
      websiteStaticState={{ ...websiteStaticState, theme: 'rba' }}
    />
  );
  const button = document.createElement('button');
  button.setAttribute('data-gtm-click', '');
  button.setAttribute('data-gtm-dl-event', 'cta_click');
  button.setAttribute('data-gtm-dl-link-name', 'Explore');
  document.body.appendChild(button);

  fireEvent.click(button);
  expect(window.dataLayer).toEqual([{ event: 'cta_click', link_name: 'Explore' }]);

  unmount();
  fireEvent.click(button);
  expect(window.dataLayer).toHaveLength(1);
  button.remove();
});
