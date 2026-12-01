import { pushToDataLayer } from 'helpers/GoogleTagManager/data-layer';

export const fireGtmAbandonEvent = (dataLayer: Record<string, unknown>) => {
  if (globalThis.window === undefined) {
    return;
  }

  pushToDataLayer(dataLayer);
};
