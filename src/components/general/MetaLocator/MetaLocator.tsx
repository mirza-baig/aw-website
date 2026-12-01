'use client';

import { event as trackEvent } from '@sitecore-content-sdk/events';
import Component from 'helpers/Component/Component';
import { StringConstants } from 'lib/constants/string-constants';
import { clearSessionStorageItems } from 'lib/utils/client-storage-utils/clear-session-storage-items';
import { setSessionStorageItems } from 'lib/utils/client-storage-utils/set-session-storage-items';
import { withDatasourceCheck } from 'lib/utils/sitecore-utils/with-datasource-check';
import { useCallback, useEffect, useRef } from 'react';

import { Sitecore } from '.sitecore/AndersenWindows.model';

type MetaLocatorProps = Sitecore.Components.General.MetaLocator.MetaLocator;

function escapeHtmlAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

type MetaLocatorMessageDetail = {
  eventName?: string;
  locationId?: string;
  locationName?: string;
  locationCity?: string;
  locationState?: string;
  locationZip?: string;
  locationPhone?: string;
  searchZip?: string;
};

const metalocatorHostnamePattern =
  /^(?:locations\.andersenwindows\.com|[^.]+\.locationlandingpages\.com|admin\.metalocator\.com)$/;

function MetaLocator_Default(props: MetaLocatorProps) {
  const itemId = props.fields?.metaLocatorItemId?.value;
  const abandonTimeoutMinutes = Number(props.fields?.cdpInactivityMinutes?.value ?? 15);
  const abandonTimeoutMs = abandonTimeoutMinutes * 60 * 1000;
  const placeholder = `<div data-metalocator="locator" data-metalocator-itemid="${escapeHtmlAttribute(itemId ?? '')}"></div>`;
  // Match MetaLocator's injected HTML during hydration, before React can replace it.
  const locatorHtml =
    typeof document !== 'undefined' && metalocatorHostnamePattern.test(globalThis.location.hostname)
      ? (document.querySelector('[data-metalocator-content]')?.innerHTML ?? placeholder)
      : placeholder;

  const divRef = useRef<HTMLDivElement>(null);
  const mlPayloadRef = useRef<MetaLocatorMessageDetail | null>(null);
  const abandonTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abandonFiredRef = useRef(false);

  useEffect(() => {
    setSessionStorageItems({ [StringConstants.AW.WTB.ContactClickedKey]: 'false' });
  }, []);

  const clearAbandonTimeout = useCallback(() => {
    if (abandonTimeoutRef.current) {
      clearTimeout(abandonTimeoutRef.current);
      abandonTimeoutRef.current = null;
    }
  }, []);

  const baseExtensionData = useCallback((payload: MetaLocatorMessageDetail) => {
    return {
      timestamp: new Date().toISOString(),
      pageUrl: globalThis.location.href,
      referrer: document.referrer,
      dealerId: payload.locationId ?? '',
      dealerName: payload.locationName ?? '',
      dealerPhone: payload.locationPhone ?? '',
      dealerCity: payload.locationCity ?? '',
      dealerState: payload.locationState ?? '',
      dealerZip: payload.locationZip ?? '',
    };
  }, []);

  const fireMapPopupOpen = useCallback(
    (payload: MetaLocatorMessageDetail) => {
      const cdpPayload = {
        type: StringConstants.AW.WTB.MapPopupOpenEventType,
        channel: 'WEB',
        language: 'EN',
        extensionData: {
          ...baseExtensionData(payload),
          searchZip: payload.searchZip ?? '',
        },
      };

      trackEvent(cdpPayload).catch(console.debug);
    },
    [baseExtensionData]
  );

  const firePhoneClicked = useCallback(
    (payload: MetaLocatorMessageDetail) => {
      const cdpPayload = {
        type: StringConstants.AW.WTB.ContactClickEventType,
        channel: 'WEB',
        language: 'EN',
        extensionData: {
          ...baseExtensionData(payload),
        },
      };

      trackEvent(cdpPayload).catch(console.debug);
    },
    [baseExtensionData]
  );

  const fireAbandon = useCallback(
    (payload: MetaLocatorMessageDetail, includeElapsedMinutes = false) => {
      const cdpPayload = {
        type: StringConstants.AW.WTB.AbandonEventType,
        channel: 'WEB',
        language: 'EN',
        extensionData: {
          ...baseExtensionData(payload),
          ...(includeElapsedMinutes && { elapsedMinutes: abandonTimeoutMinutes }),
          searchZip: payload.searchZip ?? '',
        },
      };

      trackEvent(cdpPayload).catch(console.debug);
    },
    [abandonTimeoutMinutes, baseExtensionData]
  );

  const updateAbandonSession = useCallback(
    (payload: MetaLocatorMessageDetail) => {
      const extensionData = {
        ...baseExtensionData(payload),
        searchZip: payload.searchZip ?? '',
      };

      setSessionStorageItems({
        [StringConstants.AW.WTB.ActiveJourneyKey]: JSON.stringify({
          journey: StringConstants.AW.WTB.JourneyName,
          prevPath: globalThis.location.pathname,
          eventType: StringConstants.AW.WTB.AbandonEventType,
          payloadKey: StringConstants.AW.WTB.AbandonPayloadKey,
        }),
        [StringConstants.AW.WTB.AbandonPayloadKey]: JSON.stringify(extensionData),
      });
      clearSessionStorageItems([StringConstants.AW.WTB.AbandonEventTriggered]);
    },
    [baseExtensionData]
  );

  const clearAbandon = useCallback(() => {
    clearAbandonTimeout();
    clearSessionStorageItems([
      StringConstants.AW.WTB.ActiveJourneyKey,
      StringConstants.AW.WTB.AbandonPayloadKey,
      StringConstants.AW.WTB.AbandonEventTriggered,
    ]);
  }, [clearAbandonTimeout]);

  const startAbandonTimeout = useCallback(
    (payload: MetaLocatorMessageDetail) => {
      clearAbandonTimeout();
      abandonFiredRef.current = false;

      updateAbandonSession(payload);

      abandonTimeoutRef.current = setTimeout(() => {
        const contactClicked =
          sessionStorage.getItem(StringConstants.AW.WTB.ContactClickedKey) === 'true';
        const latestPayload = mlPayloadRef.current;

        if (contactClicked || abandonFiredRef.current || !latestPayload) {
          clearAbandonTimeout();
          return;
        }

        abandonFiredRef.current = true;
        fireAbandon(latestPayload, true);
        clearAbandon();
      }, abandonTimeoutMs);
    },
    [abandonTimeoutMs, clearAbandon, clearAbandonTimeout, fireAbandon, updateAbandonSession]
  );

  useEffect(() => {
    const handleMetaLocatorIFrameMessage = (e: Event) => {
      const payload = (e as CustomEvent<MetaLocatorMessageDetail>).detail;

      if (
        !payload?.eventName ||
        (payload.eventName !== 'ml_markeropened' && payload.eventName !== 'ml_phoneClicked')
      ) {
        return;
      }

      mlPayloadRef.current = payload;

      if (payload.eventName === 'ml_markeropened') {
        setSessionStorageItems({ [StringConstants.AW.WTB.ContactClickedKey]: 'false' });

        fireMapPopupOpen(payload);
        startAbandonTimeout(payload);
      } else if (payload.eventName === 'ml_phoneClicked') {
        setSessionStorageItems({ [StringConstants.AW.WTB.ContactClickedKey]: 'true' });
        clearAbandon();
        firePhoneClicked(payload);
      }
    };

    globalThis.addEventListener('ml-iframe-message', handleMetaLocatorIFrameMessage);

    return () => {
      globalThis.removeEventListener('ml-iframe-message', handleMetaLocatorIFrameMessage);
      clearAbandonTimeout();
    };
  }, [clearAbandon, clearAbandonTimeout, fireMapPopupOpen, firePhoneClicked, startAbandonTimeout]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      const contactClicked =
        sessionStorage.getItem(StringConstants.AW.WTB.ContactClickedKey) === 'true';
      const latestPayload = mlPayloadRef.current;

      if (abandonFiredRef.current || contactClicked || !latestPayload) {
        return;
      }

      abandonFiredRef.current = true;
      fireAbandon(latestPayload, false);
      setSessionStorageItems({ [StringConstants.AW.WTB.AbandonEventTriggered]: 'true' });
    };

    globalThis.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      globalThis.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [fireAbandon]);

  useEffect(() => {
    if (metalocatorHostnamePattern.test(globalThis.location.hostname)) {
      return;
    }

    if (props.fields?.metaLocatorScript?.value) {
      try {
        const fragment = document
          .createRange()
          .createContextualFragment(props.fields.metaLocatorScript.value);
        divRef.current?.append(fragment);
      } catch (error) {
        console.error('Error creating fragment:', error);
      }
    }
    // Suggested deps are coming from layout service. We can ignore useEffect warning.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!itemId) {
    return <></>;
  }

  return (
    <Component
      variant="full"
      backgroundVariant=""
      sectionWrapperClasses=""
      gap="gap-x-0"
      padding="px-0"
      dataComponent="general/metaLocator"
      {...props}
    >
      <div className="col-span-12">
        <div data-metalocator-content="" dangerouslySetInnerHTML={{ __html: locatorHtml }} />
        <div className="body-copy col-span-12 **:max-w-full" ref={divRef}></div>
      </div>
    </Component>
  );
}

export const Default = withDatasourceCheck(MetaLocator_Default);
