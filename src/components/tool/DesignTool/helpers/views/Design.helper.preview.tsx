import { Text } from '@sitecore-content-sdk/nextjs';
import { SliderRefType, SliderType, SliderWrapper } from 'helpers/SliderWrapper/SliderWrapper';
import SvgIcon from 'helpers/SvgIcon/SvgIcon';
import { ThemeName } from 'lib/context/ThemeContext';
import React from 'react';
import { PreviewImage } from 'src/lib/renoworks';

import { DesignToolProductProps } from '../DesignTool.types';

interface DesignPreviewProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: any;
  themeName: ThemeName;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  previewTheme: any;
  product: DesignToolProductProps;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  viewModel: any;
  isCollapsed: boolean;
  isZoomed: boolean;
  isBrandHardwareStep: boolean;
  onToggleCollapse: () => void;
  onToggleZoom: () => void;
  sliderRef: React.RefObject<SliderType | null>;
}

/**
 * Resolves every preview class name once. Keeping the zoomed/normal and
 * collapsed/open variants here means the render body below stays branch-free.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getPreviewClasses = (theme: any, isZoomed: boolean, isCollapsed: boolean) => ({
  mobileButton: theme.mobilePreview.button + (isCollapsed ? '' : theme.hide),
  mobileButtonHeader: theme.mobilePreview.buttonHeader + (isCollapsed ? '' : theme.hide),
  wrapper: theme.desktopPreview.wrapper + (isCollapsed ? theme.hide : ''),
  swiperWrapper: isZoomed
    ? theme.zoomedPreview.swiperWrapper
    : theme.desktopPreview.swiperWrapper + theme.desktopPreview.sticky,
  closeIcon: isZoomed ? theme.zoomedPreview.closeIcon : theme.desktopPreview.swiperClose,
  seriesHeader:
    theme.desktopPreview.seriesHeader +
    (isZoomed ? theme.zoomedPreview.seriesHeader : ' ') +
    (isCollapsed ? theme.hide : ''),
  swiperContainer: isZoomed
    ? theme.zoomedPreview.swiperContainer
    : theme.desktopPreview.swiperContainer,
  imageWrapper: isZoomed
    ? theme.zoomedPreview.previewImageWrapper
    : theme.desktopPreview.previewImageWrapper,
  zoomButton: theme.desktopPreview.mobileZoom + (isZoomed ? ' hidden ' : '') + ' link-button',
});

/**
 * Builds the slider configuration, including the custom pagination renderers.
 * The zoomed/normal bullet styling is resolved inside the closures so the
 * preview component itself does not branch.
 */
/** Border class for a pagination bullet, based on its active/zoomed state. */
const getBulletBorderClass = (isActive: boolean, isZoomed: boolean): string => {
  if (isActive) {
    return ' border-primary ';
  }
  return isZoomed ? ' border-transparent ' : ' border-gray md:border-transparent ';
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const buildSliderSettings = (theme: any, isZoomed: boolean, pagingText: string[]) => {
  const renderCustomPaging = (index: number) => (
    <button type="button" className={theme.desktopPreview.swiperPaginationLink}>
      {pagingText[index]}
    </button>
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const appendDots = (dots: any[]) => (
    <ul>
      {dots.map((item, index) => {
        const isActiveClass = getBulletBorderClass(
          item?.props?.className?.includes('slick-active'),
          isZoomed
        );

        const paginationClass = isZoomed
          ? theme.zoomedPreview.swiperPaginationBullet
          : theme.desktopPreview.swiperPaginationBullet;
        return (
          <li
            className={item?.props?.className + isActiveClass + paginationClass}
            key={pagingText[index]}
          >
            {item.props.children}
          </li>
        );
      })}
    </ul>
  );

  return {
    infinite: false,
    className: isZoomed
      ? theme.zoomedPreview.swiper + theme.desktopPreview.sticky
      : theme.desktopPreview.swiper + theme.desktopPreview.sticky,
    prevArrow: undefined,
    nextArrow: undefined,
    appendDots: appendDots,
    dotsClass: isZoomed
      ? theme.zoomedPreview.swiperPaginationContainer
      : theme.desktopPreview.swiperPaginationContainer,
    customPaging: renderCustomPaging,
  };
};

interface PreviewSlide {
  src?: string;
  alt?: string;
  isBrandHWCloseupImage?: boolean;
}

/**
 * Chooses the preview slides for the current step. With both an interior and
 * exterior image the slider shows two slides (the brand-hardware closeup
 * reuses the interior image); otherwise a single slide is shown.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getPreviewSlides = (viewModel: any, isBrandHardwareStep: boolean): PreviewSlide[] => {
  const interior = viewModel?.interiorImage;
  const exterior = viewModel?.exteriorImage;

  if (interior && exterior) {
    return [
      { src: interior.src, alt: interior.alt, isBrandHWCloseupImage: isBrandHardwareStep },
      isBrandHardwareStep
        ? { src: interior.src, alt: interior.alt }
        : { src: exterior.src, alt: exterior.alt },
    ];
  }

  if (interior) {
    return [{ src: interior.src, alt: interior.alt }];
  }

  if (exterior) {
    return [{ src: exterior.src, alt: exterior.alt }];
  }

  return [];
};

/**
 * Interior/exterior preview panel for the Design Tool: the collapsed mobile
 * toggle button plus the sticky desktop slider.
 */
export const DesignPreview = ({
  theme,
  themeName,
  previewTheme,
  product,
  viewModel,
  isCollapsed,
  isZoomed,
  isBrandHardwareStep,
  onToggleCollapse,
  onToggleZoom,
  sliderRef,
}: DesignPreviewProps) => {
  const classes = getPreviewClasses(theme, isZoomed, isCollapsed);
  const slides = getPreviewSlides(viewModel, isBrandHardwareStep);
  const sliderSettings = buildSliderSettings(
    theme,
    isZoomed,
    isBrandHardwareStep ? ['Closeup', 'Interior'] : ['Interior', 'Exterior']
  );

  const productName = (
    <span>
      <Text field={product.series}></Text> <Text field={product.category}></Text>
    </span>
  );

  const images = slides.map((slide) => (
    <div className={classes.imageWrapper} key={`${slide.src ?? ''}-${slide.alt ?? ''}`}>
      <PreviewImage
        theme={previewTheme}
        className={theme.desktopPreview.previewImage}
        src={slide.src}
        alt={slide.alt}
        isBrandHWCloseupImage={slide.isBrandHWCloseupImage}
      ></PreviewImage>
    </div>
  ));

  return (
    <>
      <button
        className={classes.mobileButton}
        title="Open preview images"
        aria-label="Open preview images"
        onClick={onToggleCollapse}
      >
        <h3 className={classes.mobileButtonHeader}>{productName}</h3>
        Preview
        <SvgIcon
          icon={'dropdown-arrow'}
          size="20"
          className={theme.desktopPreview.arrowUpIcon + theme.desktopPreview.arrowUpIconRotateDown}
        ></SvgIcon>
      </button>
      <div className={classes.wrapper}>
        <div className={classes.swiperWrapper}>
          <button
            className={classes.closeIcon}
            title="Toggle preview zoom"
            aria-label="Toggle preview zoom"
            onClick={onToggleZoom}
          >
            <SvgIcon
              icon={'close'}
              size="20"
              className={theme.desktopPreview.swiperCloseIcon}
            ></SvgIcon>
          </button>
          <h3 className={classes.seriesHeader}>{productName}</h3>
          <div className={classes.swiperContainer}>
            {slides.length > 1 ? (
              <SliderWrapper
                sliderSettings={sliderSettings}
                theme={themeName}
                sliderRef={sliderRef as SliderRefType}
              >
                {images}
              </SliderWrapper>
            ) : (
              images
            )}
          </div>
          <button
            type="button"
            aria-label="Zoom preview"
            className={classes.zoomButton}
            onClick={onToggleZoom}
          >
            <SvgIcon
              icon={'zoom-pinch'}
              size="20"
              className={theme.desktopPreview.mobileZoomIcon}
            ></SvgIcon>
          </button>
        </div>
        <button
          className={theme.desktopPreview.arrowUp}
          title="Hide preview images"
          aria-label="Hide preview images"
          onClick={onToggleCollapse}
        >
          {' '}
          <SvgIcon
            icon={'dropdown-arrow'}
            size="20"
            className={theme.desktopPreview.arrowUpIcon + theme.desktopPreview.arrowUpIconRotateUp}
          ></SvgIcon>
        </button>
      </div>
    </>
  );
};
