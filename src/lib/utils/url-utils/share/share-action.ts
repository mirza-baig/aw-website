import type { Debugger } from 'debug';
import { getErrorMessage } from 'lib/utils/error-utils/get-error-message';
import { ProblemDetailsResponse } from 'lib/utils/request-response-utils/responses/problem-details-response';
import { object, string } from 'yup';

import { resolveDesignShareDestination } from './share-destination';
import { decodeSharePayloadParam } from './share-payload';

/** Query body produced by the `searchParams('d')` extractor. */
export type DesignToolShareQuery = {
  d: string;
};

/** Yup schema for the share endpoint query parameters. */
export const designToolShareSchema = object({
  d: string().trim().required("Query parameter 'd' is required."),
});

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/**
 * Creates the GET handler for `/api/aw/design-tool/share`.
 *
 * Decodes the base64 `d` payload, resolves it to an allow-listed design tool
 * destination, and redirects the visitor to the design.
 */
export function createDesignToolShareHandler(logger: Debugger) {
  return async function handler(query: DesignToolShareQuery): Promise<Response> {
    let destination: URL;
    try {
      const payload = decodeSharePayloadParam(query.d);
      destination = resolveDesignShareDestination(payload, { isProduction: IS_PRODUCTION });
    } catch (error) {
      logger('rejected share payload: %s', getErrorMessage(error));
      return new ProblemDetailsResponse({
        type: 'https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.1',
        title: 'Invalid share link',
        status: 400,
        detail: getErrorMessage(error),
      });
    }

    // Every share-link click passes through here, which is the place to hook
    // up click/usage analytics once a provider is chosen.
    logger('redirecting share click to: %s', destination.href);

    return Response.redirect(destination, 302);
  };
}
