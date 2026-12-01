/**
 * Vendor-agnostic link shortener seam.
 *
 * The share endpoint and the design tool never talk to a shortening vendor
 * directly; they depend on the {@link LinkShortener} interface. The concrete
 * implementation is selected by **server-side** configuration
 * (`AW_LINK_SHORTENER_PROVIDER` — intentionally not `NEXT_PUBLIC_*`), so the
 * vendor/strategy is resolved only inside route handlers and is never exposed
 * to (or selectable from) the browser. The vendor can be swapped (or disabled)
 * without touching call sites.
 *
 * Each provider lives in its own module and is registered in {@link providers}
 * below, so adding a vendor means adding one file and one registry entry.
 *
 * The default {@link TinyUrlShortener} mints account-owned short links through
 * the official TinyURL API. {@link PassThroughShortener} returns the input URL
 * unchanged and is the fallback used when no vendor call is wanted.
 *
 * {@link LegacyTinyUrlShortener} re-enables the old free TinyURL flow for
 * verification only. Those links are unowned and can show ad interstitials or
 * affiliate redirects, so it must not be enabled outside a deliberate
 * verification window.
 *
 * Server-only module: the providers call vendor APIs directly and must not be
 * imported from client bundles.
 */

import config from 'aw.config';
import type { Debugger } from 'debug';

import { LegacyTinyUrlShortener } from './legacy-tiny-url-shortener';
import { PassThroughShortener } from './pass-through-shortener';
import { TinyUrlShortener } from './tiny-url-shortener';

/** Shortens a long URL to a shareable short link. */
export interface LinkShortener {
  /** Identifier of the active implementation, for logging/telemetry. */
  readonly name: string;
  /**
   * Returns a short link for `url`. Implementations should throw on vendor
   * failure; callers decide on fallback behavior.
   */
  shorten(url: string, signal?: AbortSignal): Promise<string>;
}

/** Registry of available providers; add a new vendor here alongside its module. */
const providers: Record<string, (logger?: Debugger) => LinkShortener> = {
  passthrough: () => new PassThroughShortener(),
  'legacy-tinyurl': () => new LegacyTinyUrlShortener(),
  tinyurl: () => new TinyUrlShortener(),
};

/**
 * Returns the configured shortener.
 *
 * An unknown or unset provider name falls back to {@link PassThroughShortener}
 * rather than to the configured default, so a typo in
 * `AW_LINK_SHORTENER_PROVIDER` never sends share traffic to a vendor by accident.
 */
export function getLinkShortener(logger?: Debugger): LinkShortener {
  const provider = (config.linkShortener?.provider ?? 'passthrough').toLowerCase();
  const factory = providers[provider];

  if (!factory) {
    logger?.('unknown link shortener provider "%s", using passthrough', provider);
    return new PassThroughShortener();
  }

  return factory(logger);
}

/**
 * Providers are re-exported here so call sites (and tests) can reach a concrete
 * implementation through the seam without importing the vendor modules
 * directly.
 */
export { LegacyTinyUrlShortener } from './legacy-tiny-url-shortener';
export { PassThroughShortener } from './pass-through-shortener';
export { TinyUrlShortener } from './tiny-url-shortener';
