import { Debug } from 'lib/constants/debug';
import { validating } from 'lib/utils/nextjs-utils/route-handlers/enhancers/validating';
import { bodyAsJson } from 'lib/utils/nextjs-utils/route-handlers/extractors/body-as-json';
import { wrap } from 'lib/utils/nextjs-utils/route-handlers/wrappers/wrap';
import { errorCatching } from 'lib/utils/nextjs-utils/route-handlers/wrappers/wraps/error-catching';
import { startStopTimings } from 'lib/utils/nextjs-utils/route-handlers/wrappers/wraps/start-stop-timing';
import {
  createDesignToolShortenHandler,
  designToolShortenSchema,
} from 'lib/utils/url-utils/share/shorten/shorten-action';

const debug = Debug.api.designTool.shortenUrl;

export { designToolShortenSchema as schema } from 'lib/utils/url-utils/share/shorten/shorten-action';

export const handler = createDesignToolShortenHandler(debug);

export const POST = wrap(
  validating({ schema: designToolShortenSchema, handler, extractor: bodyAsJson })
).in(errorCatching({ debug }), startStopTimings({ debug }));
