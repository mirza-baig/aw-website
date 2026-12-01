import { event } from '@sitecore-content-sdk/events';

import { fireGtmAbandonEvent } from './fire-gtm-abandon-event';

export const firePageNavAbandonEvent = (journeyKey: string) => {
  const rawJourney = sessionStorage.getItem(journeyKey);
  if (!rawJourney || rawJourney === 'undefined') {
    return;
  }

  const journeyData = JSON.parse(rawJourney);
  if (!journeyData.eventType || !journeyData.payloadKey) {
    return;
  }

  const rawPayload = sessionStorage.getItem(journeyData.payloadKey);
  const abandonPayload = rawPayload && rawPayload !== 'undefined' ? JSON.parse(rawPayload) : {};

  // Cuurnetly it fires GTM for RAQ abandon
  if (journeyData.eventType && journeyData.gtmFormName) {
    fireGtmAbandonEvent({
      event: journeyData.eventType,
      form_name: journeyData.gtmFormName,
    });
  }
  event({
    type: journeyData.eventType,
    channel: 'WEB',
    language: 'EN',
    ext: {
      ...abandonPayload,
    },
  }).catch(console.error);
};
