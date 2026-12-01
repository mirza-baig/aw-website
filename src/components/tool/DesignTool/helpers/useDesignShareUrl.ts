'use client';

import { useAsPath } from 'lib/hooks/use-as-path';
import { buildDesignShareUrl } from 'lib/utils/url-utils/share/share-url';
import { useCallback, useRef, useState, useSyncExternalStore } from 'react';

/** Backend route that resolves the configured shortener (server-side only). */
const SHORTEN_ENDPOINT = '/api/aw/design-tool/shorten-url';

/**
 * Per-design cache of short URLs so re-opening the share menu does not mint a
 * new short link for the same design. Module-scoped, client-only.
 */
const shortUrlCache = new Map<string, string>();

function subscribeNoop(): () => void {
  return () => undefined;
}

export type DesignShareUrlResult = {
  /**
   * Canonical share API URL (`/api/aw/design-tool/share?d=...`) for the
   * current design. Computed locally — always available, never requires a
   * vendor call. This is the value stored in favorites and RAQ payloads.
   */
  shareUrl: string;
  /**
   * Short URL wrapping {@link shareUrl} once one has been minted; empty until
   * then. The backend decides whether shortening happens at all
   * (`AW_LINK_SHORTENER_PROVIDER`, server-side only).
   */
  shortUrl: string;
  /**
   * True while a shortening request for the current design is in flight.
   * Share UIs use this to show a spinner while the menu-open click waits.
   */
  shortening: boolean;
  /**
   * Mints (or returns the cached) short URL for the current design. Call it
   * when the visitor opens the share menu — never during render — so a short
   * link is only created when it is actually about to be shared. Safe to
   * call repeatedly: results are cached per design and in-flight requests are
   * de-duplicated. Resolves to the short URL when available, otherwise the
   * canonical share API URL; failures fall back to the share API URL so
   * sharing keeps working.
   *
   * Accepts an optional {@link AbortSignal}: callers that can go away while
   * the request is in flight (unmount, navigation) should pass one so the
   * fetch is cancelled and the rejection surfaces as an `AbortError`.
   */
  ensureShortUrl: (signal?: AbortSignal) => Promise<string>;
};

/** True when `error` is the rejection produced by an {@link AbortSignal}. */
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * Rejects `promise` early when `signal` aborts, without cancelling the
 * underlying request — used when several callers await the same shared
 * in-flight mint and only one of them goes away.
 */
function withAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

/**
 * Shareable URL state for the current design.
 *
 * The canonical share URL is the API URL
 * (`/api/aw/design-tool/share?d=<base64 DTv1 payload>`), computed locally so
 * no network request happens during render or navigation. A short URL is
 * minted via the server-side `POST /api/aw/design-tool/shorten-url` route,
 * which selects the provider from backend configuration
 * (`AW_LINK_SHORTENER_PROVIDER`; the default `passthrough` returns the share
 * API URL unchanged). The provider is not exposed to the client.
 *
 * A short URL is only created when the visitor opens the share menu: the
 * share UI calls {@link ensureShortUrl} from the trigger's click handler,
 * holds the AddToAny menu closed while the request is in flight (showing a
 * spinner via {@link shortening}), and re-dispatches the click once the short
 * URL is cached on the trigger's `data-a2a-url`.
 *
 * `useSyncExternalStore` keeps the base URL hydration-safe: the server renders
 * an empty string and the client re-checks after hydration.
 */
export function useDesignShareUrl(): DesignShareUrlResult {
  const asPath = useAsPath();

  const getSnapshot = useCallback(() => {
    if (!asPath || typeof document === 'undefined') {
      return '';
    }

    try {
      return buildDesignShareUrl(document.location.origin + asPath);
    } catch (error) {
      console.error('[DesignSpecs] Failed to build design share URL', error);
      return '';
    }
  }, [asPath]);

  const shareUrl = useSyncExternalStore(subscribeNoop, getSnapshot, () => '');

  const [mint, setMint] = useState<{ key: string; url: string } | null>(null);
  const [shortening, setShortening] = useState(false);
  const inFlightRef = useRef<{ key: string; promise: Promise<string> } | null>(null);

  const shortUrl =
    (mint?.key === shareUrl ? mint?.url : undefined) ??
    (shareUrl ? shortUrlCache.get(shareUrl) : undefined) ??
    '';

  const ensureShortUrl = useCallback(
    async (signal?: AbortSignal): Promise<string> => {
      if (!shareUrl) {
        return '';
      }

      const cached = shortUrlCache.get(shareUrl);
      if (cached) {
        return cached;
      }

      if (inFlightRef.current?.key === shareUrl) {
        // Reuse the shared request; honor this caller's abort without
        // cancelling the fetch that other callers are still awaiting.
        return signal
          ? withAbort(inFlightRef.current.promise, signal)
          : inFlightRef.current.promise;
      }

      setShortening(true);

      const controller = new AbortController();
      const abort = () => controller.abort();
      signal?.addEventListener('abort', abort, { once: true });

      const promise = (async () => {
        try {
          const response = await fetch(SHORTEN_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: shareUrl }),
            signal: controller.signal,
          });

          if (!response.ok) {
            throw new Error(`Shorten route returned ${response.status}`);
          }

          const { shortenedUrl } = (await response.json()) as { shortenedUrl?: string };

          if (!shortenedUrl) {
            throw new Error('Shorten route returned an empty URL');
          }

          shortUrlCache.set(shareUrl, shortenedUrl);
          setMint({ key: shareUrl, url: shortenedUrl });
          return shortenedUrl;
        } finally {
          signal?.removeEventListener('abort', abort);
        }
      })();

      inFlightRef.current = { key: shareUrl, promise };

      try {
        return await promise;
      } catch (error) {
        if (isAbortError(error)) {
          // The caller went away (unmount/navigation): no fallback value for
          // it to act on, and nothing worth logging.
          throw error;
        }
        console.error('[DesignSpecs] Failed to shorten design share URL', error);
        // Fall back to the un-wrapped share API URL so sharing keeps working.
        return shareUrl;
      } finally {
        setShortening(false);
        if (inFlightRef.current?.promise === promise) {
          inFlightRef.current = null;
        }
      }
    },
    [shareUrl]
  );

  return { shareUrl, shortUrl, shortening, ensureShortUrl };
}
