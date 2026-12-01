/**
 * No-op link shortener.
 *
 * The "short" link is the (already compact) share API URL, returned unchanged.
 * This is the safe default: it keeps the share flow fully functional without
 * any vendor call, and is the fallback whenever no paid provider is configured
 * or an unknown provider name is supplied.
 *
 * Server-only module: must not be imported from client bundles.
 */

import type { LinkShortener } from './link-shortener';

export class PassThroughShortener implements LinkShortener {
  readonly name = 'passthrough';

  async shorten(url: string): Promise<string> {
    return url;
  }
}
