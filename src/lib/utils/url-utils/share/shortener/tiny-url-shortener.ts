/**
 * Official TinyURL link shortener (paid API).
 *
 * Talks to TinyURL's OpenAPI service using the HTTP bearer token issued from
 * the account's API Settings. Unlike {@link LegacyTinyUrlShortener}, links
 * created here are owned by the account, so they are not subject to the
 * unowned / ad-interstitial'd behaviour that made the legacy flow unusable in
 * production.
 *
 * The token is read from server-only configuration (`AW_TINYURL_API_KEY`) and
 * is never passed in from the browser. When the token is absent the shortener
 * fails closed: the share route answers 502 and the client falls back to the
 * canonical share URL, so a misconfigured environment degrades instead of
 * leaking an unowned link.
 *
 * Server-only module: calls the vendor directly and must not be imported from
 * client bundles.
 */

import config from 'aw.config';

import type { LinkShortener } from './link-shortener';

/**
 * Create endpoint and host, per the TinyURL OpenAPI spec
 * (https://tinyurl.com/openapi/v2.json, `POST /create`). The host is
 * configurable so the endpoint can be retargeted without a deploy; see
 * `AW_TINYURL_API_URL`.
 */
const TINYURL_API_PATH = '/create';
const TINYURL_API_TIMEOUT_MS = 5000;
/** BaseResponse.code values documented by the OpenAPI spec. */
const TINYURL_CODE_OK = 0;

export class TinyUrlShortener implements LinkShortener {
  readonly name = 'tinyurl';

  private readonly apiKey: string;
  private readonly endpoint: string;

  constructor(apiKey?: string, baseUrl?: string) {
    this.apiKey = (apiKey ?? config.linkShortener.tinyurl.apiKey).trim();
    // Strip trailing slashes with a linear scan instead of `/\/+$/`: that regex
    // re-tries the `+` run against the failing `$` at every start position, which
    // is super-linear (SonarQube typescript:S5852). Behavior is identical — any
    // number of trailing slashes is removed.
    let base = (baseUrl ?? config.linkShortener.tinyurl.apiUrl).trim();
    while (base.endsWith('/')) {
      base = base.slice(0, -1);
    }
    this.endpoint = `${base}${TINYURL_API_PATH}`;
  }

  async shorten(url: string, signal?: AbortSignal): Promise<string> {
    if (!this.apiKey) {
      throw new Error('TinyURL API key is not configured (AW_TINYURL_API_KEY).');
    }

    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      // `url` is the spec's required field; `domain`/`alias` are optional and
      // intentionally omitted so TinyURL assigns the default domain and a
      // random alias.
      //
      // `expires_at` is sent as an explicit `null` rather than omitted. Per the
      // OpenAPI spec ("Set to null so TinyURL never expires"), omitting it lets
      // the account's plan default kick in — on the bulk plan that automatically
      // stamps a finite `expires_at`, after which a shared design-tool link
      // stops redirecting. `null` has to be serialised explicitly because
      // `JSON.stringify` drops `undefined`, which would look identical to
      // omitting the key.
      body: JSON.stringify({ url, expires_at: null }),
      signal: signal ?? AbortSignal.timeout(TINYURL_API_TIMEOUT_MS),
      cache: 'no-store',
    });

    const text = (await response.text()).trim();

    if (!response.ok) {
      // The request headers/body are deliberately not included so the token
      // cannot be echoed back into logs via an upstream error payload.
      throw new Error(
        `TinyURL shortener failed (status ${response.status}): ${text.slice(0, 200)}`
      );
    }

    const parsed = parseCreateResponse(text);

    if (!parsed.shortUrl) {
      throw new Error(
        `TinyURL shortener returned no short URL (${parsed.reason}): ${text.slice(0, 200)}`
      );
    }

    return parsed.shortUrl;
  }
}

/** Outcome of parsing a `UrlAliasResponse`; exactly one field is set. */
type CreateResponse = { shortUrl: string; reason?: never } | { shortUrl?: never; reason: string };

/**
 * Extracts the minted short link from a TinyURL `UrlAliasResponse`.
 *
 * The spec shape is `{ data: { tiny_url, url, ... }, code, errors }`, where
 * `tiny_url` is the short link and `url` is the *long* URL that was passed in.
 * Only `tiny_url` is therefore accepted: reading any sibling such as `url` would
 * silently hand back the unshortened link and look like a successful shorten.
 *
 * The API can answer HTTP 200 with a non-zero `BaseResponse.code` (1 = not
 * authorized, 2 = not implemented), so the envelope is checked as well as the
 * status. Anything that is not an absolute http(s) URL is rejected, which keeps
 * an error payload from being returned as a "short" link.
 */
function parseCreateResponse(payload: string): CreateResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return { reason: 'response was not JSON' };
  }

  if (!isRecord(parsed)) {
    return { reason: 'response was not an object' };
  }

  const { code, data, errors } = parsed;
  if (code !== undefined && code !== TINYURL_CODE_OK) {
    const detail = Array.isArray(errors) ? errors.join('; ') : 'no detail';
    // JSON.stringify rather than String() so an unexpected non-primitive code
    // cannot render as "[object Object]" in the message.
    return { reason: `API code ${JSON.stringify(code)}: ${detail}` };
  }

  if (!isRecord(data) || typeof data.tiny_url !== 'string') {
    return { reason: 'data.tiny_url missing' };
  }

  const shortUrl = data.tiny_url.trim();
  if (!/^https?:\/\/\S+$/.test(shortUrl)) {
    return { reason: 'data.tiny_url was not an absolute http(s) URL' };
  }

  return { shortUrl };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
