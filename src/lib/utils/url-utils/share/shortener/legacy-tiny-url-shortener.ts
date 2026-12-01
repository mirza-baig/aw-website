/**
 * Legacy free-TinyURL link shortener.
 *
 * Kept as an opt-in provider for verifying the site behaves the same as it did
 * before the share API existed. Calls the deprecated TinyURL `api-create.php`
 * endpoint directly (server-side).
 *
 * VERIFICATION ONLY: these links are unowned, ad-interstitial'd, and
 * auto-affiliated — the root cause of the gaming-site redirect bug. Do not
 * enable outside a deliberate verification window. Prefer
 * {@link TinyUrlShortener}, which uses the authenticated official API.
 *
 * Server-only module: calls the vendor directly and must not be imported from
 * client bundles.
 */

import type { LinkShortener } from './link-shortener';

const TINYURL_API = 'https://tinyurl.com/api-create.php';
const TINYURL_RESPONSE_PATTERN = /^https?:\/\/tinyurl\.com\/\S+$/;
const TINYURL_TIMEOUT_MS = 5000;

export class LegacyTinyUrlShortener implements LinkShortener {
  readonly name = 'legacy-tinyurl';

  async shorten(url: string, signal?: AbortSignal): Promise<string> {
    const response = await fetch(`${TINYURL_API}?url=${encodeURIComponent(url)}`, {
      method: 'GET',
      signal: signal ?? AbortSignal.timeout(TINYURL_TIMEOUT_MS),
      cache: 'no-store',
    });

    const text = (await response.text()).trim();

    if (!response.ok || !TINYURL_RESPONSE_PATTERN.test(text)) {
      throw new Error(
        `TinyURL shortener failed (status ${response.status}): ${text.slice(0, 200)}`
      );
    }

    return text;
  }
}
