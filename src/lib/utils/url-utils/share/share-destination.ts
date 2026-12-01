/**
 * Resolves a decoded share payload into the destination URL for the redirect.
 * Kept separate from the route handler so the open-redirect guard is
 * unit-testable and reusable as the payload `type` registry grows.
 */

import { DESIGN_SHARE_TYPE_DT_V1, type DesignSharePayloadV1 } from './share-payload';

/** Hosts the share endpoint is allowed to redirect to. */
export const ALLOWED_DESTINATION_HOST_SUFFIXES = [
  'andersenwindows.com',
  'andersenhomedepot.com',
  'andersenluminaire.com',
  'heritagewindows.com',
  'stormdoors.com',
];

/** Local development hosts, allowed only outside production. */
export const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1']);

export function isAllowedDestinationHost(hostname: string, isProduction: boolean): boolean {
  const isLocalDev = !isProduction && LOCAL_DEV_HOSTS.has(hostname);
  const isAllowedSite = ALLOWED_DESTINATION_HOST_SUFFIXES.some(
    (suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`)
  );
  return isLocalDev || isAllowedSite;
}

/**
 * Maps a validated share payload to a destination URL.
 *
 * DTv1 carries the absolute design tool URL in `data.url`; the resolver
 * enforces https + host allowlist so a crafted payload cannot bounce
 * visitors to an unrelated site (open redirect).
 *
 * @throws Error when the payload type is unknown or the destination is not allowed.
 */
export function resolveDesignShareDestination(
  payload: DesignSharePayloadV1,
  { isProduction = true }: { isProduction?: boolean } = {}
): URL {
  if (payload.type !== DESIGN_SHARE_TYPE_DT_V1) {
    const unsupported: never = payload.type;
    throw new Error(`Unsupported share payload type: ${String(unsupported)}.`);
  }

  const destination = new URL(payload.data.url);

  if (destination.protocol !== 'https:' && !isLocalDev(destination, isProduction)) {
    throw new Error('Share destination must use https.');
  }

  if (!isAllowedDestinationHost(destination.hostname, isProduction)) {
    throw new Error('Share destination host is not allowed.');
  }

  return destination;
}

function isLocalDev(destination: URL, isProduction: boolean): boolean {
  return (
    !isProduction && destination.protocol === 'http:' && LOCAL_DEV_HOSTS.has(destination.hostname)
  );
}
