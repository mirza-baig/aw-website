import { Link as Linkfield, Text } from '@sitecore-content-sdk/nextjs';
import { pushToDataLayer } from 'helpers/GoogleTagManager/data-layer';
import { SliderType } from 'helpers/SliderWrapper/SliderWrapper';
import SvgIcon from 'helpers/SvgIcon/SvgIcon';
import { useAsPath } from 'lib/hooks/use-as-path';
import Link from 'next/link';
// Removing for temporary fix of using history: import { useRouter } from 'next/navigation';
import React, { MouseEvent, useContext, useEffect, useState } from 'react';
import { ButtonPrimaryClasses } from 'src/helpers/Button/buttons/btn--primary';
import { ButtonTertiaryClasses } from 'src/helpers/Button/buttons/btn--tertiary';
import { useTheme } from 'src/lib/context/ThemeContext';
import RenderAttribute from 'src/lib/renoworks/RenderAttribute';

import { rendererMap } from '../attributes/renderMap.helper';
import { DesignToolOptionDataProps, prepareDesignSelectionData } from '../DesignTool.helper';
import { DesignToolProductProps, DesignToolProps } from '../DesignTool.types';
import { DesignToolContext } from '../DesignToolContext.helper';
import { AWViewModelBuilder } from '../js/awviewmodelbuilder';
import { RenoworksProductSide } from '../js/renoworks';
import { useRenoworks } from '../js/renoworks-context';
import { GetUrlParts } from '../js/utils';
import { PreviewImageThemes } from '../partial/PreviewImage.theme';
import { ShortDesignUrlContext } from '../ShortDesignUrlContext';
import { useDesignShareUrl } from '../useDesignShareUrl';
import { useDesignToolCdp } from '../useDesignToolCdp';
import { DesignMobileMenu } from './Design.helper.mobilemenu';
import { DesignPreview } from './Design.helper.preview';
import { PrintDisplay } from './Design.helper.printdisplay';
import { DesignProgressBar } from './Design.helper.progressbar';
import { DesignStepNotes } from './Design.helper.stepnotes';
import { DesignTheme, DesignThemeSubType } from './Design.theme';

export type DesignToolDesignProps = DesignToolProps;

export type DesignViewProps = {
  product: DesignToolProductProps;
  options: DesignToolOptionDataProps[];
  attributeIndex: number;
  props: DesignToolProps;
};

const requiredStepTitles = new Set<string>([
  'Sizing',
  'Panels',
  'Profile',
  'Interior',
  'Exterior',
  'Glass',
]);

interface PillCTAProps {
  className?: string;
  handlePillCTAClick: (e: React.MouseEvent) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: any;
  requiredStepsCompleted: boolean;
  pillCtaText: string;
  ctaTooltip: string;
  centerButton?: boolean;
  tooltipPosition?: 'right' | 'top' | 'bottom' | 'bottomRight';
  showIcon?: boolean;
}

const PillCTA = ({
  className = '',
  handlePillCTAClick,
  theme,
  requiredStepsCompleted,
  pillCtaText,
  ctaTooltip,
  centerButton,
  tooltipPosition = 'bottom',
  showIcon = true,
}: PillCTAProps) => {
  const getTooltipClasses = () => {
    const base =
      "absolute opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 bg-[#EAEAEA] text-[#484848] text-[13px] leading-[1.3] py-[10px] px-[12px] border border-[#CCCCCC] shadow-md z-50 pointer-events-none w-max max-w-[160px] whitespace-normal text-left font-normal after:content-[''] after:absolute after:border-[6px] after:border-transparent before:content-[''] before:absolute before:border-[7px] before:border-transparent";

    switch (tooltipPosition) {
      case 'right':
        return `${base} left-full top-1/2 -translate-y-1/2 ml-3  after:right-full after:top-1/2 after:-translate-y-1/2 after:border-r-[#EAEAEA] before:right-full before:top-1/2 before:-translate-y-1/2 before:border-r-[#CCCCCC]`;
      case 'top':
        return `${base} bottom-full left-1/2 -translate-x-1/2 mb-3  after:top-full after:left-1/2 after:-translate-x-1/2 after:border-t-[#EAEAEA] before:top-full before:left-1/2 before:-translate-x-1/2 before:border-t-[#CCCCCC]`;
      case 'bottomRight':
        return `${base} top-full right-[-10px] mt-[12px] after:bottom-full after:left-[20px] after:border-b-[#EAEAEA] before:bottom-full before:left-[19px] before:border-b-[#CCCCCC]`;
      case 'bottom':
      default:
        return `${base} top-full left-1/2 -translate-x-1/2 mt-3  after:bottom-full after:left-1/2 after:-translate-x-1/2 after:border-b-[#EAEAEA] before:bottom-full before:left-1/2 before:-translate-x-1/2 before:border-b-[#CCCCCC]`;
    }
  };

  return (
    <div className={`flex ${centerButton ? 'justify-center' : 'justify-end'} w-full ${className}`}>
      <div className="group relative flex items-center">
        <button
          type="button"
          onClick={handlePillCTAClick}
          className={`${theme.ctaSection.pillCTA} ${
            requiredStepsCompleted
              ? theme.ctaSection.pillCTAActive
              : theme.ctaSection.pillCTAInactive
          }`}
        >
          {pillCtaText}
          {showIcon && <SvgIcon icon="double-arrow-right" size="14" className="ml-2" />}
        </button>
        {!requiredStepsCompleted && <div className={getTooltipClasses()}>{ctaTooltip}</div>}
      </div>
    </div>
  );
};

// eslint-disable-next-line prettier/prettier
export const Design = ({ product, options, props }: DesignViewProps) => { // NOSONAR
  // Removing for temporary fix of using history: const router = useRouter();
  const asPath = useAsPath();
  const { designToolRouter, routeData } = useContext(DesignToolContext);
  const legacyAWViewModel = routeData.legacyAWViewModel ?? new AWViewModelBuilder();

  const { viewModel } = useRenoworks();
  const progressBar = viewModel?.progressBar;
  const brandProgressBar = viewModel?.brandProgressBar;
  const { themeName, themeData } = useTheme(DesignTheme());
  const theme = (themeData as DesignThemeSubType).classes;

  const [attributeIndex, setAttributeIndex] = useState<number>(0);
  const [pendingRAQOpen, setPendingRAQOpen] = useState(false);
  const pendingRAQOpenRef = React.useRef(false);
  const previewTheme = useTheme(PreviewImageThemes()).themeData;

  const [mobileMenuIsVisible, setMobileMenuIsVisible] = useState(false);
  const [previewIsCollapsed, setPreviewIsCollapsed] = useState(false);
  const refProgressBarMobile = React.useRef<HTMLUListElement>(null);
  const refProgressBarDesktop = React.useRef<HTMLUListElement>(null);
  const refSlider = React.useRef<SliderType | null>(null);
  const refSummaryModal = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!viewModel) {
      return;
    }

    const rawPath = globalThis.location.pathname + globalThis.location.hash;
    const urlParts = GetUrlParts(rawPath);
    let newIndex = Number.parseInt(urlParts.attributeIndex) ?? 0;

    if (newIndex < 0) {
      newIndex = 0;
    }
    if (newIndex >= viewModel.attributes.length) {
      newIndex = viewModel.attributes.length - 1;
    }

    // URL-to-state sync after mount: the step index lives in the URL hash,
    // which is empty during SSR. Deriving it during render would mismatch
    // hydration for deep-linked URLs, so it is applied once the real URL is
    // available.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAttributeIndex(newIndex);
  }, [viewModel, product?.id]);

  useEffect(() => {
    const container = refProgressBarDesktop.current;
    if (!container) {
      return;
    }
    const active = container.querySelector(`#Tab-${attributeIndex}`) as HTMLElement | null;

    if (!active) {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      return;
    }
    active.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [attributeIndex]);

  useEffect(() => {
    const container = refProgressBarMobile.current;
    if (!container) {
      return;
    }
    const active = container.querySelector(`#Tab-${attributeIndex}`) as HTMLElement | null;

    active?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [attributeIndex]);

  /// Attributes
  const [previewIsZoomed, setPreviewIsZoomed] = React.useState(false);

  const resetDesign = () => {
    const urlParts = GetUrlParts(asPath);
    const newPath = `${urlParts.pathName}#/${product.id}/0`;

    // Temporary fix for router.replace(newPath, { scroll: false }); not working in 16.2
    globalThis.history.pushState(null, '', newPath);
  };

  const isFinalStep = () => {
    return attributeIndex === (viewModel?.attributes?.length ?? 0) - 1;
  };

  const isBrandHardwareStep = () => {
    const brandProgressBarLength = viewModel?.brandProgressBar?.length ?? 0;

    const returnValue =
      (brandProgressBarLength > 0 &&
        attributeIndex >= viewModel?.brandProgressBar[0]?.startIndex &&
        attributeIndex <= viewModel?.brandProgressBar[brandProgressBarLength - 1]?.startIndex) ||
      false;
    return returnValue;
  };

  const stepHeading = () => {
    return isFinalStep() ? product.summaryHeading : product.designHeading;
  };

  const stepSubhead = () => {
    return isFinalStep() ? product.summarySubhead : product.designSubhead;
  };

  /// Methods
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const attributeOptionGroupSelected = (optionGroup: any, collection?: any[]) => {
    collection?.forEach(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (option: any) => {
        option._isSelected = false;
        option._isClicked = false;
      }
    );
    optionGroup._isClicked = true;
    optionGroup._isSelected = true;

    if (
      optionGroup.options &&
      !optionGroup.options.some(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (option: any) => option.isSelected
      )
    ) {
      optionGroup.options[0]._isSelected = true;
    }

    updateSettings(optionGroup.productSettingChanges);
    updateVisibleImage(optionGroup.imageSide);

    // Reset Abandon Event TIMER ON USER INTERACTION
    startOrResetAbandonTimer();
    // Keep stored payload resumeUrl in sync with the URL query params written by updateSettings.
    if (getDesignStarted()) {
      fireDesignUpdate();
    } else {
      fireDesignStart();
    }
  };

  /* eslint-disable @typescript-eslint/no-explicit-any */
  const attributeOptionSelected = (option: any, collection?: any[]) => {
    collection?.forEach((option: any) => {
      /* eslint-enable @typescript-eslint/no-explicit-any */
      option._isSelected = false;
      option._isClicked = false;
    });
    option._isClicked = true;
    option._isSelected = true;
    updateSettings(option.productSettingChanges);
    updateVisibleImage(option.imageSide);

    // Reset Abandon Event TIMER ON USER INTERACTION
    startOrResetAbandonTimer();
    // Keep stored payload resumeUrl in sync with the URL query params written by updateSettings.
    if (getDesignStarted()) {
      fireDesignUpdate();
    } else {
      fireDesignStart();
    }
  };

  const updateVisibleImage = (imageSide: number) => {
    if (imageSide != RenoworksProductSide.Both && refSlider?.current) {
      switch (imageSide) {
        case RenoworksProductSide.Interior:
          refSlider?.current.slickGoTo(0);
          break;
        case RenoworksProductSide.Exterior:
          refSlider?.current.slickGoTo(1);
          break;
      }
    }
  };

  const {
    getDesignStarted,
    startOrResetAbandonTimer,
    fireDesignStart,
    fireDesignUpdate,
    fireDesignProgress,
    fireRequestQuoteClick,
  } = useDesignToolCdp({ product, props, attributeIndex });

  const goToStep = (index: number) => {
    const urlParts = GetUrlParts(asPath);
    const queryPart = urlParts.query ? `?${urlParts.query}` : '';
    const newPath = `${urlParts.pathName}${queryPart}#/${product.id}/${index ?? 0}`;

    const isSummaryStep = index === (viewModel?.attributes?.length ?? 0) - 1;

    prepareDesignSelectionData(`Jump To Step ${index + 1}`, isSummaryStep, product, viewModel);
    // Back button should leave the tool entirely.
    globalThis.history.pushState(null, '', newPath);
    if (index !== attributeIndex) {
      fireDesignProgress();
    }
  };

  const nextAttribute = () => {
    const urlParts = GetUrlParts(asPath);
    const queryPart = urlParts.query ? `?${urlParts.query}` : '';
    const newPath = `${urlParts.pathName}${queryPart}#/${urlParts.option}/${attributeIndex + 1}`;

    const isSummaryStep = attributeIndex + 1 === (viewModel?.attributes?.length || 0) - 1;

    prepareDesignSelectionData('Next Step', isSummaryStep, product, viewModel);

    // Back button should leave the tool entirely.
    globalThis.history.pushState(null, '', newPath);

    // Push URL first so setAbandonSession captures the step the user is navigating TO.
    fireDesignProgress();
  };

  const previousAttribute = () => {
    const urlParts = GetUrlParts(asPath);
    const queryPart = urlParts.query ? `?${urlParts.query}` : '';

    // previous button pressed always means you are not on the summary step
    prepareDesignSelectionData('Previous Step', false, product, viewModel);

    if (attributeIndex === 0) {
      //  Back button should leave the tool entirely.
      globalThis.history.pushState(
        null,
        '',
        `${urlParts.pathName}${queryPart}#/${product.parentId}`
      );
    } else {
      //  Back button should leave the tool entirely.
      globalThis.history.pushState(
        null,
        '',
        `${urlParts.pathName}${queryPart}#/${urlParts.option}/${attributeIndex - 1}`
      );
    }
    // Push URL first so setAbandonSession captures the step the user is navigating TO.
    fireDesignProgress();
  };

  const toggleMobileMenu = () => {
    setMobileMenuIsVisible((visible) => !visible);
  };

  const togglePreviewCollapse = () => {
    setPreviewIsCollapsed((collapsed) => !collapsed);
  };

  const togglePreviewZoom = () => {
    setPreviewIsZoomed(!previewIsZoomed);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updateSettings = (changes: any) => {
    const updatedProductSettingValues = viewModel?.renoworksResult.productSettingValues.clone();
    for (const change of changes) {
      change.apply(updatedProductSettingValues);
    }

    const pathParts = GetUrlParts(asPath);
    const queryString = updatedProductSettingValues?.toURLQueryString();

    const newPath = `${pathParts.pathName}${queryString ? '?' + queryString : ''}#/${
      pathParts.option
    }/${attributeIndex}`;

    // Temporary fix for router.replace(newPath, { scroll: false }); not working in 16.2
    globalThis.history.pushState(null, '', newPath);
  };

  const shouldShowCTA = () => {
    try {
      const regExp = /nocta=([^?&#]*)/g;
      const matches = regExp.exec(location.search);

      if (matches != null && (matches[1].toLowerCase() === 'true' || matches[1] === '1')) {
        return false;
      }
    } catch {}

    return true;
  };

  const handleDesignRequestQuote = () => {
    const _selections = viewModel?._selectedOptions.reduce(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (accumulator: any, currentValue: any) => {
        accumulator[currentValue.title] = currentValue.value;
        return accumulator;
      },
      {}
    );

    let hostName = '';
    try {
      const requestAQuoteUrl = props.fields?.getAQuoteLink?.value?.href;
      if (requestAQuoteUrl?.indexOf('://') >= 0) {
        hostName = new URL(requestAQuoteUrl).host;
      } else {
        hostName = globalThis.location.hostname;
      }
    } catch {}

    const destinationURL = props.fields?.getAQuoteLink?.value?.href?.split('?')[0];

    pushToDataLayer({
      event: 'design_tool_get_quote',
      link_text: props.fields?.getAQuoteLink?.value?.text,
      link_url: destinationURL == 'undefined' ? '' : destinationURL,
      link_domain: destinationURL == 'undefined' ? '' : hostName,
      product_name: props.fields?.product?.name,
      product_id: _selections['Product ID#'] ?? '',
      interior_color: _selections['Interior Color'] ?? '',
      exterior_color: _selections['Exterior Color'] ?? '',
    });
  };

  const handleDesignRequestQuoteModalOpen = (
    e?: MouseEvent<HTMLButtonElement, globalThis.MouseEvent>
  ) => {
    e?.preventDefault();

    const _selections = viewModel?._selectedOptions.reduce(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (accumulator: any, currentValue: any) => {
        accumulator[currentValue.title] = currentValue.value;
        return accumulator;
      },
      {}
    );

    // Trigger Design tool to RAQ click payload.
    fireRequestQuoteClick();

    refSummaryModal.current?.classList.remove(theme.designSummary.containerHidden);
    // For GTM tracking
    globalThis.dispatchEvent(new CustomEvent('aw-raq-opened'));
    pushToDataLayer({
      event: 'design_tool_get_quote',
      link_text: props.fields?.getAQuoteLink?.value?.text,
      product_name: props.fields?.product?.name,
      product_id: _selections['Product ID#'] ?? '',
      interior_color: _selections['Interior Color'] ?? '',
      exterior_color: _selections['Exterior Color'] ?? '',
    });
  };

  const hasDesignToolPlaceholder = Object.keys(props.rendering?.placeholders ?? {}).some((key) =>
    key.startsWith('designtool-')
  );
  const lastRequiredStepIndex =
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    progressBar?.reduce((maxIndex: number, item: any) => {
      if (requiredStepTitles.has(item?.title)) {
        return Math.max(maxIndex, item.startIndex);
      }
      return maxIndex;
    }, -1) ?? -1;
  const requiredStepsCompleted =
    lastRequiredStepIndex === -1 || attributeIndex >= lastRequiredStepIndex;

  // Resolve pill CTA text from whichever Sitecore field is populated.
  const pillCtaText = props.fields?.skipCtaText?.value?.trim() || undefined;
  const ctaTooltip = props.fields?.ctaToolTip?.value;

  const skipCtaSelect = props.fields?.skipCtaSelect?.value || undefined;
  const ctaDestination = skipCtaSelect === 'Summary' ? 'Summary' : 'Raq';
  const shouldShowPill = !!skipCtaSelect;
  const showPillIcon = ctaDestination !== 'Raq';

  const handlePillCTAClick = (e: React.MouseEvent) => {
    if (!requiredStepsCompleted) {
      e?.preventDefault();
      return;
    }

    if (ctaDestination === 'Raq') {
      if (hasDesignToolPlaceholder) {
        pendingRAQOpenRef.current = true;
        setPendingRAQOpen(true);
        goToStep((viewModel?.attributes?.length || 0) - 1);
      } else {
        handleDesignRequestQuote();
        if (props.fields?.getAQuoteLink?.value?.href) {
          globalThis.location.assign(props.fields.getAQuoteLink.value.href);
        }
      }
    } else {
      // Default: skip to summary only
      goToStep((viewModel?.attributes?.length || 0) - 1);
    }
  };
  const summaryCtaText = props.fields?.summaryCtaText?.value || undefined;
  const handleSummaryPillCTAClick = (e: React.MouseEvent) => {
    e?.preventDefault();

    if (hasDesignToolPlaceholder) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      handleDesignRequestQuoteModalOpen(undefined as any);
    } else {
      handleDesignRequestQuote();
      if (props.fields?.getAQuoteLink?.value?.href) {
        globalThis.location.assign(props.fields.getAQuoteLink.value.href);
      }
    }
  };
  // --- Pill CTA Logic End ---

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    let attempts = 0;
    const maxAttempts = 30; // 3 seconds max

    const attemptOpen = () => {
      attempts++;
      const finalStep = isFinalStep();
      const hasRef = !!refSummaryModal.current;
      const refFlag = pendingRAQOpenRef.current;

      if (!refFlag) {
        return;
      }

      if (finalStep && hasRef) {
        pendingRAQOpenRef.current = false;
        setPendingRAQOpen(false);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        handleDesignRequestQuoteModalOpen(undefined as any);
      } else if (attempts < maxAttempts) {
        timeoutId = setTimeout(attemptOpen, 100);
      } else {
        pendingRAQOpenRef.current = false;
        setPendingRAQOpen(false);
      }
    };

    if (pendingRAQOpenRef.current) {
      attemptOpen();
    }

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attributeIndex, pendingRAQOpen, viewModel]);

  // Canonical share URL (API endpoint), computed locally. No shorten request
  // happens on render or navigation; a short URL is only minted server-side
  // when the share menu opens or a Request-a-Quote form is submitted. The
  // state is passed to nested forms via ShortDesignUrlContext so RAQ can send
  // the short URL, falling back to the canonical share URL.
  const designShareUrl = useDesignShareUrl();

  // Stable context value so nested RAQ forms only re-render when the share
  // state actually changes (not on every Design render).
  const shortDesignUrlValue = React.useMemo(
    () => ({
      shareUrl: designShareUrl.shareUrl,
      shortUrl: designShareUrl.shortUrl,
      ensureShortUrl: designShareUrl.ensureShortUrl,
    }),
    [designShareUrl.shareUrl, designShareUrl.shortUrl, designShareUrl.ensureShortUrl]
  );

  // CDP start/update/RAQ/abandon tracking lives in useDesignToolCdp so this
  // view component stays focused on rendering.

  return (
    legacyAWViewModel && (
      <div className={theme.stepDesign}>
        <div className={theme.stepContainer}>
          <h2 className={theme.stepHeading + (isFinalStep() ? '' : ' max-md:hidden')}>
            <Text field={stepHeading()} encode={false}></Text>
          </h2>
          <h3 className={theme.stepSubhead + (isFinalStep() ? '' : ' max-md:hidden')}>
            <Text field={stepSubhead()} encode={false}></Text>
          </h3>
          <div className={theme.stepWrapper}>
            <div className={theme.stepRow}>
              <div className={theme.imgSlider}>
                <DesignProgressBar
                  items={progressBar}
                  theme={theme}
                  variant="mobile"
                  attributeIndex={attributeIndex}
                  goToStep={goToStep}
                  listRef={refProgressBarMobile}
                />

                {/* Mobile PillCTA — only rendered when a CTA label is configured in Sitecore */}
                {shouldShowPill && !isFinalStep() && (
                  <PillCTA
                    className="mt-1.25 mb-8 md:hidden"
                    handlePillCTAClick={handlePillCTAClick}
                    theme={theme}
                    requiredStepsCompleted={requiredStepsCompleted}
                    pillCtaText={pillCtaText}
                    ctaTooltip={ctaTooltip}
                    centerButton={true}
                    tooltipPosition="bottom"
                    showIcon={showPillIcon}
                  />
                )}

                {/* Mobile Summary Step CTA Pill — final step only */}
                {isFinalStep() && !!summaryCtaText && (
                  <PillCTA
                    className="mt-1.25 mb-8 md:hidden"
                    handlePillCTAClick={handleSummaryPillCTAClick}
                    theme={theme}
                    requiredStepsCompleted={true}
                    pillCtaText={summaryCtaText}
                    ctaTooltip={''}
                    centerButton={true}
                    tooltipPosition="bottom"
                    showIcon={false}
                  />
                )}

                <DesignPreview
                  theme={theme}
                  themeName={themeName}
                  previewTheme={previewTheme}
                  product={product}
                  viewModel={viewModel}
                  isCollapsed={previewIsCollapsed}
                  isZoomed={previewIsZoomed}
                  isBrandHardwareStep={isBrandHardwareStep()}
                  onToggleCollapse={togglePreviewCollapse}
                  onToggleZoom={togglePreviewZoom}
                  sliderRef={refSlider}
                />
              </div>
              {/* ----Desktop Design ---- */}
              <div className={theme.attributes.attributes}>
                <DesignProgressBar
                  items={progressBar}
                  theme={theme}
                  variant="desktop"
                  attributeIndex={attributeIndex}
                  goToStep={goToStep}
                  listRef={refProgressBarDesktop}
                />

                {/* Desktop progress-bar PillCTA row — only rendered when a Pill label is configured in Sitecore */}
                {shouldShowPill && !isFinalStep() && (
                  <div className="relative mb-6 hidden w-full items-center justify-center pt-2.5 md:flex">
                    <div className="absolute top-1/2 z-0 h-0.5 w-full -translate-y-1/2 bg-[#D8D8D8]"></div>
                    <PillCTA
                      className="relative z-10"
                      handlePillCTAClick={handlePillCTAClick}
                      theme={theme}
                      requiredStepsCompleted={requiredStepsCompleted}
                      pillCtaText={pillCtaText}
                      centerButton={true}
                      ctaTooltip={ctaTooltip}
                      tooltipPosition="bottomRight"
                      showIcon={showPillIcon}
                    />
                  </div>
                )}

                {/* Desktop Summary Step CTA Pill — final step only */}
                {isFinalStep() && !!summaryCtaText && (
                  <div className="relative mb-6 hidden w-full items-center justify-center pt-[10px] pl-[37px] md:flex">
                    <div className="absolute top-1/2 z-0 h-[2px] w-full -translate-y-1/2 bg-[#D8D8D8]"></div>
                    <PillCTA
                      className="relative z-10"
                      handlePillCTAClick={handleSummaryPillCTAClick}
                      theme={theme}
                      requiredStepsCompleted={true}
                      pillCtaText={summaryCtaText}
                      centerButton={true}
                      ctaTooltip={''}
                      tooltipPosition="bottomRight"
                      showIcon={false}
                    />
                  </div>
                )}

                <ul
                  className={
                    theme.attributes.attributeMenuList +
                    (isFinalStep() ? theme.attributes.attributeMenuListFinal : '')
                  }
                >
                  {viewModel?.attributes[attributeIndex]?.tertiaryLinks.map(
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    (link: any) => (
                      <li className={theme.attributes.attributeMenuListItem} key={link.value.href}>
                        <Link
                          href={link.value.href}
                          className={theme.attributes.attributeMenuLink}
                          target="_blank"
                        >
                          <span>{link.value.text}</span>
                        </Link>
                      </li>
                    )
                  )}
                  <li className={theme.attributes.attributeMenuListItem + theme.hideMobile}>
                    <button
                      className={theme.attributes.attributeMenuLink}
                      title={'Clear My Choices'}
                      aria-label={'Clear My Choices'}
                      onClick={() => {
                        resetDesign();
                      }}
                    >
                      Clear My Choices{' '}
                      <SvgIcon
                        icon="close"
                        size="16"
                        className="inline-block align-middle"
                      ></SvgIcon>
                    </button>
                  </li>
                </ul>
                {isBrandHardwareStep() && (
                  <div className="mt-8">
                    {brandProgressBar?.map(
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      (brandProgressBarItem: any, index: number) => (
                        <span key={'span_group_button_' + index}>
                          <button
                            className={
                              (brandProgressBarItem.startIndex === attributeIndex
                                ? theme.tabActive
                                : theme.tabInactive) + theme.tabButton
                            }
                            onClick={() => {
                              goToStep(brandProgressBarItem.startIndex);
                            }}
                          >
                            {brandProgressBarItem.title}
                          </button>
                        </span>
                      )
                    )}
                  </div>
                )}
                <ShortDesignUrlContext value={shortDesignUrlValue}>
                  <RenderAttribute
                    props={viewModel?.attributes[attributeIndex]}
                    rendererMap={rendererMap}
                    viewModel={viewModel?.attributes[attributeIndex]}
                    selectedOptions={viewModel?.selectedOptions}
                    onUpdateOption={attributeOptionSelected}
                    onUpdateOptionGroup={attributeOptionGroupSelected}
                    attributeIndex={attributeIndex}
                    maxAttributeIndex={viewModel?.attributes?.length || 20}
                    modalRef={refSummaryModal}
                    placeholder={props.placeholder}
                  ></RenderAttribute>
                </ShortDesignUrlContext>
                <div
                  className={theme.ctaSection.ctaSection + (isFinalStep() ? ' final-step' : ' ')}
                >
                  <button
                    className={theme.ctaSection.mobileMenuButton}
                    title="Toggle mobile menu"
                    aria-label="Toggle mobile menu"
                    onClick={toggleMobileMenu}
                  >
                    <SvgIcon
                      icon={'ellipsis'}
                      size="20"
                      className={theme.ctaSection.mobileMenuButtonIcon}
                    ></SvgIcon>
                  </button>
                  <div className="flex w-full flex-col">
                    {/* Top Row: Desktop nav-area PillCTA — only rendered when a Pill label is configured in Sitecore */}
                    {!isFinalStep() && shouldShowPill && (
                      <div className="flex w-full justify-end">
                        <PillCTA
                          className="mb-2 hidden md:flex"
                          handlePillCTAClick={handlePillCTAClick}
                          theme={theme}
                          requiredStepsCompleted={requiredStepsCompleted}
                          pillCtaText={pillCtaText}
                          ctaTooltip={ctaTooltip}
                          tooltipPosition="top"
                          showIcon={showPillIcon}
                        />
                      </div>
                    )}

                    {/* Bottom Row: Previous (left) and Next/Action (right) */}
                    <div className={theme.ctaSection.navigationLinkContainer}>
                      <button
                        className={
                          theme.ctaSection.navigationLink +
                          theme.ctaSection.navigationLinkContainerSecondaryButton +
                          ButtonTertiaryClasses(themeName).btnClass
                        }
                        title="Move to previous step"
                        aria-label="Move to previous step"
                        onClick={previousAttribute}
                      >
                        Previous
                      </button>

                      {!isFinalStep() ? (
                        <button
                          className={
                            theme.ctaSection.navigationLink +
                            theme.ctaSection.navigationLinkContainerPrimaryButton +
                            ButtonPrimaryClasses(themeName).btnClass +
                            ' ml-auto' /* Added ml-auto to push right */
                          }
                          title="Move to next step"
                          aria-label="Move to next step"
                          onClick={nextAttribute}
                        >
                          Next <SvgIcon icon="arrow" size="16" className="ml-1"></SvgIcon>
                        </button>
                      ) : hasDesignToolPlaceholder ? (
                        <button
                          onClick={(e) => handleDesignRequestQuoteModalOpen(e)}
                          className={
                            theme.ctaSection.navigationLink +
                            theme.ctaSection.navigationLinkRAQButton +
                            ButtonPrimaryClasses(themeName).btnClass +
                            ' ml-auto' /* Added ml-auto to push right */
                          }
                          title={props.fields?.getAQuoteLink?.value?.text}
                          id="request_a_quote"
                        >
                          {props.fields?.getAQuoteLink?.value?.text ?? 'Request A Quote'}
                        </button>
                      ) : (
                        shouldShowCTA() &&
                        props.fields?.getAQuoteLink?.value?.href && (
                          <Linkfield
                            onClick={handleDesignRequestQuote}
                            field={props.fields?.getAQuoteLink}
                            className={
                              theme.ctaSection.navigationLink +
                              theme.ctaSection.navigationLinkContainerPrimaryButton +
                              ButtonPrimaryClasses(themeName).btnClass +
                              ' ml-auto' /* Added ml-auto to push right */
                            }
                          ></Linkfield>
                        )
                      )}
                    </div>
                  </div>
                </div>
                <DesignMobileMenu
                  theme={theme}
                  product={product}
                  options={options}
                  asPath={asPath}
                  isVisible={mobileMenuIsVisible}
                  onClose={toggleMobileMenu}
                  onGoToStart={() => designToolRouter.goToStart(asPath)}
                  onResetDesign={resetDesign}
                />
                {viewModel?.attributes[attributeIndex]?.component == 'SizingAttribute' && (
                  <div className={theme.ctaSection.ctaSection}>
                    <p className={theme.ctaSection.optionsDisclaimer}>
                      *Showing height options for selected width
                    </p>
                    <p className={theme.ctaSection.optionsDisclaimer}>
                      *Installer will finalize sizing with you at a later stage
                    </p>
                  </div>
                )}
                <DesignStepNotes attribute={viewModel?.attributes[attributeIndex]} theme={theme} />
                <div className={theme.ctaSection.ctaSection + (isFinalStep() ? ' final-step' : '')}>
                  {product.text.disclaimer && (
                    <p className={theme.ctaSection.optionsDisclaimer}>
                      <Text field={product.text.disclaimer} encode={false}></Text>
                    </p>
                  )}
                </div>
                {isFinalStep() && (
                  <div className={theme.ctaSection.subMenuContainer}>
                    <span className={theme.ctaSection.sectionText}>Design a Different:</span>
                    <ul className={theme.ctaSection.subMenu}>
                      {options.map(
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        (option: any) => (
                          <li
                            className={
                              theme.ctaSection.subMenuList + theme.ctaSection.subMenuListBorder
                            }
                            key={option.id}
                          >
                            <a
                              href={'#/' + option.id}
                              className={theme.ctaSection.subMenuLink}
                              title={'Design a different ' + option.heading?.value}
                              aria-label={'Design a different ' + option.heading?.value}
                              onClick={(e) => {
                                e.preventDefault();
                                const urlParts = GetUrlParts(asPath);
                                globalThis.history.pushState(
                                  null,
                                  '',
                                  `${urlParts.pathName}#/${option.id}`
                                );
                              }}
                            >
                              <Text field={option.heading}></Text>
                            </a>
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <PrintDisplay theme={theme} product={product} viewModel={viewModel} />
      </div>
    )
  );
};
