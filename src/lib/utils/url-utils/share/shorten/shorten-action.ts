/**
 * Server-side short-URL minting for shareable Design Tool URLs.
 *
 * The browser never chooses or learns the shortening provider: it asks this
 * action (via `POST /api/aw/design-tool/shorten-url`) to shorten a canonical
 * share API URL, and the provider is resolved from backend configuration
 * (`AW_LINK_SHORTENER_PROVIDER`). With the default `tinyurl` provider the URL is
 * minted through the official TinyURL API; the `passthrough` provider returns
 * the share API URL unchanged, so no vendor call happens at all.
 *
 * Abuse guard: only canonical share URLs (`/api/aw/design-tool/share?d=...`)
 * hosted on an allow-listed Andersen host can be shortened, so the route
 * cannot be used as a general-purpose shortener for arbitrary links.
 */

import type { Debugger } from 'debug';
import { ProblemDetailsResponse } from 'lib/utils/request-response-utils/responses/problem-details-response';
import { object, string } from 'yup';

import { isAllowedDestinationHost } from '../share-destination';
import { DESIGN_SHARE_PATH } from '../share-url';
import { getLinkShortener } from '../shortener/link-shortener';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const MAX_URL_LENGTH = 4096;

/** Request body accepted by the shorten endpoint. */
export type DesignToolShortenBody = {
  url: string;
};

/** Yup schema for the shorten endpoint request body. */
export const designToolShortenSchema = object({
  url: string().trim().required("Field 'url' is required.").max(MAX_URL_LENGTH, 'URL is too long.'),
});

/**
 * Validates that `url` is a canonical share API URL on an allowed host.
 *
 * @throws Error when the URL is not absolute, not on the allow-list, or not a
 * share endpoint URL.
 */
export function assertShareApiUrl(url: string, isProduction: boolean = IS_PRODUCTION): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('URL must be absolute.');
  }

  const secure =
    parsed.protocol === 'https:' ||
    (!isProduction &&
      parsed.protocol === 'http:' &&
      isAllowedDestinationHost(parsed.hostname, false));

  if (!secure || !isAllowedDestinationHost(parsed.hostname, isProduction)) {
    throw new Error('URL host is not allowed.');
  }

  if (parsed.pathname !== DESIGN_SHARE_PATH) {
    throw new Error(`URL must be a design share URL (${DESIGN_SHARE_PATH}).`);
  }

  return parsed;
}

/**
 * Creates the POST handler for `/api/aw/design-tool/shorten-url`.
 *
 * Validates the payload, shortens the canonical share URL with the configured
 * server-side provider, and returns the result. On vendor failure the handler
 * responds 502 so the client can fall back to the un-wrapped share URL.
 *
 * @param logger Debugger scoped to the shorten endpoint.
 */
export function createDesignToolShortenHandler(logger: Debugger) {
  return async function handler(body: DesignToolShortenBody): Promise<Response> {
    try {
      assertShareApiUrl(body.url);
    } catch (error) {
      logger('rejected shorten request: %s', error instanceof Error ? error.message : error);
      return new ProblemDetailsResponse({
        type: 'https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.1',
        title: 'Invalid share URL',
        status: 400,
        detail: error instanceof Error ? error.message : 'Invalid share URL.',
      });
    }

    const shortener = getLinkShortener(logger);

    try {
      const shortenedUrl = await shortener.shorten(body.url);

      logger('shortened share URL with provider "%s"', shortener.name);

      return Response.json(
        { shortenedUrl, provider: shortener.name },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    } catch (error) {
      logger(
        'shortener "%s" failed: %s',
        shortener.name,
        error instanceof Error ? error.message : error
      );
      return new ProblemDetailsResponse({
        type: 'https://datatracker.ietf.org/doc/html/rfc9110#section-15.6.3',
        title: 'Shortener unavailable',
        status: 502,
      });
    }
  };
}
