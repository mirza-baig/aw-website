import { Debug } from 'lib/constants/debug';
import { validating } from 'lib/utils/nextjs-utils/route-handlers/enhancers/validating';
import { searchParams } from 'lib/utils/nextjs-utils/route-handlers/extractors/search-params';
import { wrap } from 'lib/utils/nextjs-utils/route-handlers/wrappers/wrap';
import { errorCatching } from 'lib/utils/nextjs-utils/route-handlers/wrappers/wraps/error-catching';
import { startStopTimings } from 'lib/utils/nextjs-utils/route-handlers/wrappers/wraps/start-stop-timing';
import {
  createDesignToolShareHandler,
  designToolShareSchema,
} from 'lib/utils/url-utils/share/share-action';

const debug = Debug.api.designTool.share;

const handler = createDesignToolShareHandler(debug);

export const GET = wrap(
  validating({
    schema: designToolShareSchema,
    handler,
    extractor: searchParams('d'),
  })
).in(errorCatching({ debug }), startStopTimings({ debug }));
