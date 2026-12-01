import { Item, Link, useSitecore } from '@sitecore-content-sdk/nextjs';
import { Spinner } from 'helpers/Spinner';
import SvgIcon from 'helpers/SvgIcon/SvgIcon';
import { useTheme } from 'lib/context/ThemeContext';
import environment from 'lib/environment';
import { AttributeRendererProps } from 'lib/renoworks';
import { shareServicesToExclude, useA2AScript } from 'lib/utils/react-utils/use-a2a-script';
import { useBVScript } from 'lib/utils/react-utils/use-bv-script';
import { useFavoriteDesigns } from 'lib/website/favorite-designs/use-favorite-designs';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DesignToolQueryItem } from 'src/app/api/aw/design-tool/design-tool-option-by-id/get-option-by-id';

import { FilterForProduct, MapProduct, prepareDesignSelectionData } from '../DesignTool.helper';
import { DesignToolProductProps } from '../DesignTool.types';
import { SummaryViewModel } from '../js/designtool';
import { RelatedProduct } from '../partial/RelatedProduct.helper';
import { isAbortError, useDesignShareUrl } from '../useDesignShareUrl';
import { SummaryAttributeTheme, SummaryAttributeThemeSubType } from './SummaryAttribute.theme';

const SummaryAttribute = ({
  props,
  modalRef,
  placeholder,
}: AttributeRendererProps<SummaryViewModel>) => {
  const { themeName, themeData } = useTheme(SummaryAttributeTheme());
  const theme = (themeData as SummaryAttributeThemeSubType).classes;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { page } = useSitecore();
  const language = page.layout.sitecore.context.language ?? 'en';

  const favoritesButton = useRef<HTMLButtonElement>(null);

  // Canonical share URL (API endpoint), computed locally. The short URL is
  // minted server-side when the share menu opens, before AddToAny
  // initializes, so the menu always carries the final link. Favorites store
  // the canonical share URL.
  const { shareUrl, shortUrl, shortening, ensureShortUrl } = useDesignShareUrl();
  const { favoriteDesigns, addFavoriteDesign, removeFavoriteDesign } = useFavoriteDesigns();

  const getFavoriteText = useCallback(
    (candidateUrl?: string) => {
      const designs = Array.isArray(favoriteDesigns) ? favoriteDesigns : [];
      if (
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        designs.some((design: any) => design?.shareUrl === (candidateUrl ?? shareUrl ?? 'zzz'))
      ) {
        return 'Remove From My Favorites';
      }
      return 'Add To My Favorites';
    },
    [favoriteDesigns, shareUrl]
  );

  const favoriteText = getFavoriteText();
  const [relatedProduct, setRelatedProduct] = useState<DesignToolProductProps>();
  const a2aScriptState = useA2AScript();

  useBVScript({ environment, theme: themeName });

  // The short URL is only created when the visitor opens the share menu.
  // AddToAny initializes lazily on the first click of the Share link: the
  // click is held (spinner shows while the short URL is minted), then
  // `a2a.init('page')` runs and the click is replayed so the menu opens with
  // the final link in place.
  const shareLinkRef = useRef<HTMLAnchorElement>(null);
  const a2aReadyRef = useRef(false);
  const shareUrlReadyForMenuRef = useRef<string | null>(null);
  const pendingOpenRef = useRef<string | null>(null);

  useEffect(() => {
    const anchor = shareLinkRef.current;
    const container = anchor?.parentElement;
    if (!anchor || !container || a2aScriptState !== 'ready') {
      return;
    }

    // Aborts an in-flight shorten request on teardown so its continuation
    // can't touch a detached anchor or replay a click for a design the
    // visitor has left.
    const controller = new AbortController();

    const onClickCapture = (event: MouseEvent) => {
      // AddToAny is initialized and the short URL attempt for the current
      // design has settled — let the menu open normally.
      if (a2aReadyRef.current && shareUrlReadyForMenuRef.current === shareUrl) {
        return;
      }

      // A shorten attempt for this design is already holding a click.
      if (pendingOpenRef.current === shareUrl) {
        return;
      }

      // Hold the click: stop href navigation / AddToAny from opening the
      // menu until the short URL attempt for this design has completed.
      event.preventDefault();
      event.stopImmediatePropagation();
      pendingOpenRef.current = shareUrl;

      void (async () => {
        try {
          // Resolves with the short URL, or the canonical share URL when
          // shortening failed (the next menu open retries). Rejects with an
          // AbortError once this effect has torn down.
          const finalUrl = await ensureShortUrl(controller.signal);

          if (controller.signal.aborted || !globalThis.a2a) {
            return;
          }

          // React may not have re-rendered yet — put the verified URL on the
          // trigger before AddToAny reads it.
          anchor.dataset.a2aUrl = finalUrl;

          if (!a2aReadyRef.current) {
            globalThis.a2a.init('page');
            a2aReadyRef.current = true;
          }

          shareUrlReadyForMenuRef.current = shareUrl;
          // Replay the click now that the menu is initialized with the final URL.
          anchor.click();
        } catch (error) {
          if (!isAbortError(error)) {
            console.error('[DesignSpecs] Failed to prepare design share URL', error);
          }
        } finally {
          pendingOpenRef.current = null;
        }
      })();
    };

    // Captured on the parent so it runs during the capture phase, which
    // always precedes AddToAny's click handler on the anchor itself
    // (target-phase listeners fire in registration order, so listening on the
    // anchor would not guarantee ordering).
    container.addEventListener('click', onClickCapture, true);
    return () => {
      controller.abort();
      container.removeEventListener('click', onClickCapture, true);
    };
  }, [a2aScriptState, shareUrl, ensureShortUrl]);

  const productSeries = props.product?.series?.value;
  const productCategory = props.product?.category?.value;

  const a2aSubjectText = useCallback(() => {
    return 'Check out this ' + productSeries + ' ' + productCategory + ' from Andersen Windows.';
  }, [productSeries, productCategory]);

  const a2aBodyText = useCallback(() => {
    return (
      'Here is a ' +
      productSeries +
      ' ' +
      productCategory +
      ' that I designed on AndersenWindows.com.'
    );
  }, [productSeries, productCategory]);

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

  const favoriteDesign = () => {
    const design = {
      url: window.location.href,
      seriesCategory: props?._product.series.value,
      interiorImage: props?._interiorImage,
      exteriorImage: props?._exteriorImage,
      selections: props?._selectedOptions,
      // Store the canonical share API URL, not a vendor short link, so
      // favorites stay forward-friendly.
      shareUrl,
      productDetailUrl: props?._product.links.detail.value.href,
      requestAQuoteUrl: props?._requestAQuote?.value.href,
      findADealerUrl: props?._product?.links?.findADealer?.value.href,
      createdDate: new Date().toISOString(),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any;

    const existing = Array.isArray(favoriteDesigns)
      ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
        favoriteDesigns.find((d: any) => d?.shareUrl === (shareUrl ?? 'zzz'))
      : undefined;
    if (existing) {
      // guard and cast to avoid "unknown" type compile error
      if (typeof removeFavoriteDesign === 'function') {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (removeFavoriteDesign as any)(existing.createdDate);
      } else {
        console.warn('removeFavoriteDesign is not a function', removeFavoriteDesign);
      }
    } else if (typeof addFavoriteDesign === 'function') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (addFavoriteDesign as any)(design);
    } else {
      console.warn('addFavoriteDesign is not a function', addFavoriteDesign);
    }

    // keep compatibility with any listeners that watch localStorage changes
    const storageEvent = new StorageEvent('storage', {
      key: 'aw_favoritedesigns',
      newValue: JSON.stringify(favoriteDesigns),
    });
    window.dispatchEvent(storageEvent);
  };

  useEffect(() => {
    if (globalThis.a2a_config) {
      globalThis.a2a_config.onclick = 1;
      globalThis.a2a_config.num_services = 8;
      globalThis.a2a_config.exclude_services = shareServicesToExclude;
      globalThis.a2a_config.templates = globalThis.a2a_config.templates ?? {};
      globalThis.a2a_config.callbacks = globalThis.a2a_config.callbacks ?? [];

      // Registered per effect run (deps change with the view model), so the
      // entry is spliced back out on cleanup — otherwise the global callback
      // array grows unbounded and keeps stale closures over old props alive.
      const shareCallback = {
        share: () => {
          // The short URL is finalized before the menu initializes; this is a
          // cached no-op kept as a safety net.
          void ensureShortUrl().catch((error: unknown) => {
            if (!isAbortError(error)) {
              console.error('[DesignSpecs] Failed to shorten design share URL', error);
            }
          });
          return prepareDesignSelectionData('Share My Design', props.product, props);
        },
      };

      globalThis.a2a_config.callbacks.push(shareCallback);

      globalThis.a2a_config.templates = {
        email: {
          subject: a2aSubjectText(),
          body: a2aBodyText() + '\n${link}',
        },
        sms: {
          body: a2aBodyText() + '\n${link}',
        },
      };

      return () => {
        const callbacks = globalThis.a2a_config?.callbacks;
        if (Array.isArray(callbacks)) {
          const index = callbacks.indexOf(shareCallback);
          if (index !== -1) {
            callbacks.splice(index, 1);
          }
        }
      };
    }
  }, [a2aScriptState, a2aSubjectText, a2aBodyText, props, ensureShortUrl]);

  useEffect(() => {
    async function getProductById() {
      const itemId = props?.relatedProduct?.id;
      if (!itemId) {
        return;
      }

      try {
        const response = await fetch('/api/aw/design-tool/design-tool-product-by-id', {
          method: 'POST',
          body: JSON.stringify({ itemId: itemId, language }),
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (response.ok) {
          const queryResultItem = (await response.json()) as Item & DesignToolQueryItem;
          if (FilterForProduct(queryResultItem)) {
            const mappedProduct = MapProduct([], queryResultItem);
            setRelatedProduct(mappedProduct);
          }
        } else {
          console.error('Error:', response.statusText);
        }
      } catch (error) {
        console.error('Error occurred:', error);
      }
    }
    getProductById();
  }, [props, props?.relatedProduct?.id, language, pathname, searchParams]);

  const handleDesignRequestQuoteModalClose = () => {
    modalRef?.current?.classList.add(theme.designSummary.containerHidden);
  };
  return (
    <div className={theme.attributeOption}>
      <div className={theme.summaryHeaderContainer}>
        <p className={`${theme.summaryHeader} ${theme.earmark}`}>All of your window details</p>
        <div className={theme.summaryHeaderRight}>
          <ul className={theme.summaryHeaderMenu}>
            <li className={theme.summaryHeaderListItem}>
              {/*<!-- AddToAny BEGIN -->*/}
              <a
                ref={shareLinkRef}
                className={theme.subMenuListLink + ' a2a_dd gtm-click '}
                href={`https://www.addtoany.com/share#url=${encodeURIComponent(shortUrl || shareUrl)}`}
                data-a2a-url={shortUrl || shareUrl}
              >
                {shortening ? (
                  <span className="mr-[2px] inline-flex align-middle">
                    <Spinner size={14} />
                  </span>
                ) : (
                  <SvgIcon icon="share" className="mr-[2px]" />
                )}
                Share My Design
              </a>
              {/*<!-- AddToAny END -->*/}
            </li>
            <li className={theme.summaryHeaderListItem}>
              <button
                type="button"
                className={theme.subMenuListLink + ' link-button'}
                onClick={() => {
                  prepareDesignSelectionData('Print', props.product, props);
                  window.print();
                }}
              >
                <SvgIcon icon="print" className="mr-[2px]" /> Print
              </button>
            </li>
          </ul>
        </div>
      </div>
      <div className={theme.tableWrapper}>
        <table className={theme.table}>
          <tbody>
            {props.selectedOptions.map(
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              (option: any, index: number) => (
                <tr key={index} className={theme.trow}>
                  <td className={theme.tdAsset}>{option.title}</td>
                  <td className={theme.tdValue}>{option.value}</td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
      <div className={theme.linkContainer}>
        <div className={theme.linkContainerRight}>
          {shouldShowCTA() && props.product.links.findADealer?.value?.url && (
            <Link
              field={props.product.links.findADealer}
              className={theme.subMenuListLink + theme.primaryLink + theme.sectionLink}
              target="_blank"
            ></Link>
          )}
        </div>
      </div>
      {shouldShowCTA() && props.favoritesLink && (
        <div className={theme.favoriteContainer}>
          <button
            type="button"
            className={theme.favoriteLink + ' link-button'}
            onClick={favoriteDesign}
            ref={favoritesButton}
            data-product-id={props.product.productId}
          >
            <SvgIcon
              icon={'favorite'}
              size="20"
              fillId="currentColor"
              className={theme.favoriteLinkIcon}
            ></SvgIcon>
            {favoriteText}
          </button>
        </div>
      )}
      {relatedProduct?.id && (
        <div className={theme.relatedContainer}>
          <h3 className={theme.relatedHeader}>You may also like</h3>
          <RelatedProduct {...relatedProduct} />
        </div>
      )}
      <div
        className={theme.designSummary.container + theme.designSummary.containerHidden}
        ref={modalRef}
      >
        <button
          type="button"
          aria-label="Close"
          className={theme.designSummary.closeButton + ' appearance-none border-0 p-0'}
          onClick={handleDesignRequestQuoteModalClose}
        >
          <SvgIcon icon="close" size="24" className={theme.designSummary.closeButtonIcon}></SvgIcon>
        </button>
        {placeholder}
      </div>
    </div>
  );
};

SummaryAttribute.nameString = 'SummaryAttribute';

export default SummaryAttribute;
