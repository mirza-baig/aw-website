import { FormsConstants } from 'lib/constants/forms-constants';
import { clearSessionStorageItems } from 'lib/utils/client-storage-utils/clear-session-storage-items';
import { setSessionStorageItems } from 'lib/utils/client-storage-utils/set-session-storage-items';

import { buildPersonalizePayload } from './build-personalize-payload';

type Attribute = {
  id?: string;
  key?: string;
  constantValue?: string;
  constantText?: string;
};

type CreateAbandonPayloadProps = {
  abandonEventType?: string;
  attributes: Attribute[];
};

export const createAbandonPayload = ({
  abandonEventType,
  attributes,
}: CreateAbandonPayloadProps) => {
  const formStep = Number(sessionStorage.getItem(FormsConstants.AW.Form.CCPFormStep) || 1);

  return buildPersonalizePayload({
    eventType: abandonEventType,
    attributes,
    additionalExt: {
      stepAbandonedAt: formStep,
    },
  });
};

type SetAbandonSessionProps = {
  activeJourneyKey?: string;
  journeyName?: string;
  abandonEventType?: string;
  abandonPayloadKey?: string;
  abandonEventTriggered?: string;
  payload?: unknown;
  gtmFormName?: string;
};

export const setAbandonSession = ({
  activeJourneyKey,
  journeyName,
  abandonEventType,
  abandonPayloadKey,
  abandonEventTriggered,
  payload,
  gtmFormName,
}: SetAbandonSessionProps) => {
  if (!activeJourneyKey || !abandonPayloadKey) {
    return;
  }

  // Check against undefined/null payloads.
  if (payload === undefined || payload === null) {
    return;
  }

  setSessionStorageItems({
    [activeJourneyKey]: JSON.stringify({
      journey: journeyName,
      prevPath: globalThis.location.pathname,
      eventType: abandonEventType,
      payloadKey: abandonPayloadKey,
      gtmFormName: gtmFormName,
    }),
    [abandonPayloadKey]: JSON.stringify(payload),
  });

  if (abandonEventTriggered) {
    clearSessionStorageItems([abandonEventTriggered]);
  }
};
