import { createContext } from 'react';

/**
 * Shareable URL state for the current design, provided to nested forms such
 * as Request-a-Quote.
 *
 * `shareUrl` is the canonical share API URL, always available and never
 * requiring a vendor call. `shortUrl` is the short URL once one has been
 * minted (empty until then). `ensureShortUrl` mints the short URL on demand
 * and resolves to the best-known URL — the short URL when available,
 * otherwise the canonical share URL — so callers can always fall back.
 */
export type ShortDesignUrlValue = {
  /** Canonical share API URL (`/api/aw/design-tool/share?d=...`). */
  shareUrl: string;
  /** Vendor short URL once minted; empty until then. */
  shortUrl: string;
  /**
   * Mints (or returns the cached) short URL, falling back to {@link shareUrl}.
   * Accepts an optional {@link AbortSignal} so callers that unmount (or
   * navigate away) mid-request can cancel the in-flight shorten call; the
   * rejection then surfaces as an `AbortError` instead of a fallback value.
   */
  ensureShortUrl: (signal?: AbortSignal) => Promise<string>;
};

const emptyValue: ShortDesignUrlValue = {
  shareUrl: '',
  shortUrl: '',
  ensureShortUrl: async () => '',
};

export const ShortDesignUrlContext = createContext<ShortDesignUrlValue>(emptyValue);
