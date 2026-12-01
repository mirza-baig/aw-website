import { event } from '@sitecore-content-sdk/events';
import { StringConstants } from 'lib/constants/string-constants';
import { setAbandonSession as setAbandonSessionHelper } from 'lib/personalize/form-abandon-event';
import { clearSessionStorageItems } from 'lib/utils/client-storage-utils/clear-session-storage-items';
import { setSessionStorageItems } from 'lib/utils/client-storage-utils/set-session-storage-items';
import { useEffect, useRef } from 'react';

import { DesignToolProductProps, DesignToolProps } from './DesignTool.types';
import { useRenoworks } from './js/renoworks-context';
import { GetUrlParts } from './js/utils';
import { buildResumeUrl } from './resume-url';

type UseDesignToolCdpParams = {
  product: DesignToolProductProps;
  props: DesignToolProps;
  attributeIndex: number;
};

/**
 * CDP (Sitecore Personalize) tracking for the Design Tool: start / update /
 * RAQ-click / abandon events, the inactivity abandon timer, and the resume
 * URL that is embedded in every payload.
 *
 * Extracted from the `Design` view so the view component stays focused on
 * rendering; the event payload shapes and storage keys are unchanged.
 */
export const useDesignToolCdp = ({ product, props, attributeIndex }: UseDesignToolCdpParams) => {
  const { viewModel } = useRenoworks();
  const progressBar = viewModel?.progressBar;

  const DESIGN_STARTED_KEY = StringConstants.AW.DesignTool.DesignStartedKey;

  const getDesignStarted = () => {
    return sessionStorage.getItem(DESIGN_STARTED_KEY) === 'true';
  };

  const setDesignStarted = (started: boolean) => {
    setSessionStorageItems({
      [DESIGN_STARTED_KEY]: String(started),
    });
  };

  const getQueryParams = () => {
    const params = new URLSearchParams(globalThis.location.search);
    return {
      width: params.get('widIn') || '',
      height: params.get('hgtIn') || '',
      frameColor: params.get('frameColor') || '',
      frameColorExt: params.get('frameColorExt') || '',
      glass: params.get('glass') || '',
      hardware: params.get('hardware') || '',
      grille: params.get('grilleStyle') || '',
    };
  };

  const extractColor = (value?: string | null) => {
    if (!value) {
      return '';
    }
    const regex = /color=([^;]+)/;
    const result = regex.exec(value);

    return result ? result[1] : '';
  };

  const abandonReasonRef = useRef<'timeout' | 'navigation' | null>(null);
  const getCurrentAttributeIndex = () => {
    const urlParts = GetUrlParts(globalThis.location.pathname + globalThis.location.hash);
    return Number(urlParts.attributeIndex || 0);
  };
  const progressBarRef = useRef(progressBar);
  useEffect(() => {
    progressBarRef.current = progressBar;
  }, [progressBar]);

  const getStepCount = () => {
    return viewModel?.attributes?.length ?? progressBarRef?.current?.length ?? 1;
  };

  const getBasePayload = (currentIndex?: number) => {
    const params = getQueryParams();
    type SelectedOption = { title: string; value: string };
    const getSelectedValue = (title: string) => {
      return (
        viewModel?._selectedOptions?.find((o: SelectedOption) => o.title === title)?.value || ''
      );
    };

    const getValue = (paramValue: string | undefined, title: string) => {
      return paramValue || getSelectedValue(title);
    };

    return {
      timestamp: new Date().toISOString(),
      pageUrl: globalThis.location.href,
      // Product info
      productSeries: product?.series?.value,
      productType: product?.productType?.value,
      productName: product?.productFullName,
      productId: product?.productId,
      // Attribute selections info from URL
      attributeIndex: currentIndex,
      widthIn: getValue(params.width, 'Unit Width'),
      heightIn: getValue(params.height, 'Unit Height'),

      frameColor: getValue(params.frameColor, 'Interior Color'),
      glass: getValue(params.glass, 'Glass'),
      hardware: getValue(params.hardware, 'Hardware'),
      grillesStyle: getValue(params.grille, 'Grille Pattern'),

      interiorColor: extractColor(params.frameColor || getSelectedValue('Interior Color')),
      exteriorColor: extractColor(params.frameColorExt || getSelectedValue('Exterior Door Color')),
      // Number of steps
      totalNumberOfSteps: getStepCount() - 1,
    };
  };
  const abandonTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abandonStartedRef = useRef(false);
  const abandonCancelledRef = useRef(false);
  const abandonFiredRef = useRef(false);

  const abandonTimeoutMinutes = Number(props?.fields?.cdpInactivityMinutes?.value ?? 10);
  const abandonTimeoutMs = abandonTimeoutMinutes * 60 * 1000;

  const clearAbandonTimeout = () => {
    if (abandonTimeoutRef.current) {
      clearTimeout(abandonTimeoutRef.current);
      abandonTimeoutRef.current = null;
    }
  };

  const startOrResetAbandonTimer = () => {
    if (!abandonStartedRef.current || abandonCancelledRef.current) {
      return;
    }
    clearAbandonTimeout();
    abandonTimeoutRef.current = setTimeout(() => {
      abandonReasonRef.current = 'timeout';
      fireAbandonEvent();
    }, abandonTimeoutMs);
  };
  const getResumeUrl = () => {
    const glassReachedInStorage =
      sessionStorage.getItem(StringConstants.AW.DesignTool.GlassReachedKey) === 'true';

    // Check if the current step is Glass right now
    const currentIndex = getCurrentAttributeIndex();
    const currentStepTitle = progressBar?.find(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (item: any) => item.startIndex === currentIndex
    )?._title;
    const glassReachedNow = currentStepTitle === 'Glass';

    const glassReached = glassReachedInStorage || glassReachedNow;
    // Using length rather than length -1 because some steps have 2 attributes and
    // length-1 sometimes lands on the second attribute of the last step, which is not the Summary step.
    const summaryIndex = getStepCount() - 1;

    // When glass has been reached, resume should land on Summary regardless of current step.
    return buildResumeUrl(undefined, glassReached && summaryIndex > 0 ? summaryIndex : undefined);
  };

  // For Page Nav Abandon Event
  const getAbandonPayload = () => {
    const glassReached =
      sessionStorage.getItem(StringConstants.AW.DesignTool.GlassReachedKey) === 'true';

    return {
      ...getBasePayload(getCurrentAttributeIndex()),
      resumeUrl: getResumeUrl(),
      referrer: document.referrer,
      designComplete: glassReached,
    };
  };
  const setAbandonSession = () => {
    setAbandonSessionHelper({
      activeJourneyKey: StringConstants.AW.DesignTool.ActiveJourneyKey,
      journeyName: StringConstants.AW.DesignTool.JourneyName,
      abandonEventType: StringConstants.AW.DesignTool.AbandonEventType,
      abandonPayloadKey: StringConstants.AW.DesignTool.AbandonPayloadKey,
      abandonEventTriggered: StringConstants.AW.DesignTool.AbandonEventTriggered,
      payload: getAbandonPayload(),
    });
  };
  // START Event - US #311
  const fireDesignStart = () => {
    setDesignStarted(true);
    // For Page Nav Abandon Event
    setAbandonSession();
    setSessionStorageItems({
      [StringConstants.AW.DesignTool.GlassReachedKey]: 'false',
    });
    const startPayload = {
      type: StringConstants.AW.DesignTool.StartEventType,
      channel: 'WEB',
      language: 'EN',
      ext: {
        ...getBasePayload(getCurrentAttributeIndex()),
        referrer: document.referrer,
        resumeUrl: getResumeUrl(),
      },
    };

    event(startPayload)
      .then(() => console.log('[CDP] Design Tool fireStart payload:', startPayload))
      .catch((err) => console.error('[CDP] Design Tool fireStart Event error', err));

    // START ABANDON TIMER
    abandonStartedRef.current = true;
    abandonCancelledRef.current = false;
    abandonFiredRef.current = false;
    startOrResetAbandonTimer();
  };

  // SEPARATE GLASS TRACKING
  useEffect(() => {
    const currentStepTitle = progressBar?.find(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (item: any) => item.startIndex === attributeIndex
    )?._title;

    if (currentStepTitle === 'Glass') {
      setSessionStorageItems({
        [StringConstants.AW.DesignTool.GlassReachedKey]: 'true',
      });
      // Refresh the stored abandon payload now that GlassReachedKey is true,
      // so a navigation-away abandon fires with designComplete=true and resumeUrl→Summary.

      setAbandonSession();
    }
  }, [attributeIndex, progressBar]);

  // Update EVENT - US #312
  const fireDesignUpdate = (changedAttribute?: string, changedValue?: string) => {
    const updatePayload = {
      type: StringConstants.AW.DesignTool.UpdateEventType,
      channel: 'WEB',
      language: 'EN',
      ext: {
        ...getBasePayload(getCurrentAttributeIndex()),
        // Resume link — fragment-free so it survives email and link tracking, see resume-url.ts
        resumeUrl: getResumeUrl(),
        // Attribute selections info from URL
        changedAttribute: changedAttribute || '', //gtmItemHeader
        changedValue: changedValue || '', //gtmItemDetail
      },
    };
    event(updatePayload)
      .then(() => console.log('[CDP] Design Tool fireUpdate payload:', updatePayload))
      .catch((err) => console.error('[CDP] Design Tool fireUpdate Event error', err));

    // For Page Nav Abandon Event
    setAbandonSession();

    // Re-Initiate ABANDON TIMER
    abandonStartedRef.current = true;
    abandonCancelledRef.current = false;
    abandonFiredRef.current = false;
    startOrResetAbandonTimer();
  };

  const fireDesignProgress = (changedAttribute?: string, changedValue?: string) => {
    if (attributeIndex === 0) {
      setSessionStorageItems({
        [StringConstants.AW.DesignTool.GlassReachedKey]: 'false',
      });
    }

    if (!getDesignStarted()) {
      fireDesignStart();
      return;
    }

    fireDesignUpdate(changedAttribute, changedValue);
  };

  // Move to RAQ Event - US #315
  const fireRequestQuoteClick = () => {
    // Reset design-start tracking for the next design flow
    setDesignStarted(false);

    // CANCEL Abandon Event TIMER
    abandonCancelledRef.current = true;
    clearAbandonTimeout();

    const fromExperience =
      sessionStorage.getItem(StringConstants.AW.DesignTool.FromExperienceKey) === 'true';
    const experienceId =
      sessionStorage.getItem(StringConstants.AW.DesignTool.ExperienceIdKey) || '';

    const payload = {
      type: StringConstants.AW.DesignTool.RAQClickEventType,
      channel: 'WEB',
      language: 'EN',
      ext: {
        ...getBasePayload(getCurrentAttributeIndex()),
        // UC-03 Experience linking
        fromExperience: fromExperience,
        experienceId: experienceId,

        // Resume link — fragment-free so it survives email and link tracking, see resume-url.ts
        resumeUrl: getResumeUrl(),
      },
    };

    event(payload)
      .then(() => console.log('[CDP] Design tool - RAQ Click payload:', payload))
      .catch((err) => console.error('[CDP] Design tool - RAQ Click error', err));

    clearSessionStorageItems([
      // Abandon Event sessions
      StringConstants.AW.DesignTool.ActiveJourneyKey,
      StringConstants.AW.DesignTool.AbandonPayloadKey,
      StringConstants.AW.DesignTool.AbandonEventTriggered,
      // Design Tool Sessions
      StringConstants.AW.DesignTool.GlassReachedKey,
      StringConstants.AW.DesignTool.DesignStartedKey,
      // Experience Sessions
      StringConstants.AW.DesignTool.FromExperienceKey,
      StringConstants.AW.DesignTool.ExperienceIdKey,
    ]);
  };
  // Abandon Event - US #313
  const fireAbandonEvent = () => {
    if (abandonFiredRef.current || abandonCancelledRef.current) {
      return;
    }
    abandonFiredRef.current = true;

    let sitecoreCdpExtensionData;
    const storedPayload = sessionStorage.getItem(StringConstants.AW.DesignTool.AbandonPayloadKey);
    if (storedPayload) {
      try {
        sitecoreCdpExtensionData = JSON.parse(storedPayload);
      } catch (e) {
        console.error('[CDP] Error parsing stored abandon payload', e);
      }
    }

    if (sitecoreCdpExtensionData) {
      // Ensure referrer is current and designComplete is updated from storage
      sitecoreCdpExtensionData.referrer = document.referrer;
      sitecoreCdpExtensionData.designComplete =
        sessionStorage.getItem(StringConstants.AW.DesignTool.GlassReachedKey) === 'true';
    } else {
      // Fallback to generating it, though it might be incomplete if viewModel is gone
      sitecoreCdpExtensionData = {
        ...getBasePayload(getCurrentAttributeIndex()),
        resumeUrl: getResumeUrl(),
        referrer: document.referrer,
        designComplete:
          sessionStorage.getItem(StringConstants.AW.DesignTool.GlassReachedKey) === 'true',
      };
    }

    if (abandonReasonRef.current === 'timeout') {
      sitecoreCdpExtensionData.elapsedMinutes = abandonTimeoutMinutes;
    }

    const payload = {
      type: StringConstants.AW.DesignTool.AbandonEventType,
      channel: 'WEB',
      language: 'EN',
      ext: sitecoreCdpExtensionData,
    };

    event(payload)
      .then(() => console.log('[CDP] Design Tool ABANDON:', payload))
      .catch((err) => console.error('[CDP] Abandon error', err));
    // Clear the Timer
    clearAbandonTimeout();
  };
  // Send abandon event if user leaves the page before submitting the form
  useEffect(() => {
    const handleBeforeUnload = () => {
      abandonReasonRef.current = 'navigation';
      fireAbandonEvent();
      setSessionStorageItems({
        [StringConstants.AW.DesignTool.AbandonEventTriggered]: 'true',
      });
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearAbandonTimeout();
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abandonTimeoutMinutes]);

  return {
    getDesignStarted,
    startOrResetAbandonTimer,
    fireDesignStart,
    fireDesignUpdate,
    fireDesignProgress,
    fireRequestQuoteClick,
  };
};
