/* eslint-disable @typescript-eslint/no-explicit-any */
import { ShortDesignUrlContext } from 'components/tool/DesignTool/helpers/ShortDesignUrlContext';
import {
  isAbortError,
  useDesignShareUrl,
} from 'components/tool/DesignTool/helpers/useDesignShareUrl';
import { Spinner } from 'helpers/Spinner';
import SvgIcon from 'helpers/SvgIcon/SvgIcon';
import environment from 'lib/environment';
import { AttributeRendererProps, SummaryViewModel } from 'lib/renoworks';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTheme } from 'src/lib/context/ThemeContext';
import { shareServicesToExclude, useA2AScript } from 'src/lib/utils/react-utils/use-a2a-script';
import { useBVScript } from 'src/lib/utils/react-utils/use-bv-script';
import { useFavoriteDesigns } from 'src/lib/website/favorite-designs/use-favorite-designs';

import { SummaryAttributeTheme, SummaryAttributeThemeSubType } from './PDT_SummaryAttribute.theme';

const SummaryAttribute = ({
  viewModel,
  selectedOptions,
  props,
  modalRef,
  placeholder,
}: AttributeRendererProps<SummaryViewModel>) => {
  const { themeName, themeData } = useTheme(SummaryAttributeTheme());
  const theme = (themeData as SummaryAttributeThemeSubType).classes;

  const favoritesButton = useRef<HTMLButtonElement>(null);

  // Canonical share URL (API endpoint), computed locally. The short URL is
  // minted server-side when the share menu opens, before AddToAny
  // initializes, so the menu always carries the final link. Favorites store
  // the canonical share URL. The state is passed to the nested
  // Request-a-Quote form via ShortDesignUrlContext.
  const { shareUrl, shortUrl, shortening, ensureShortUrl } = useDesignShareUrl();

  // Stable context value so the nested RAQ form only re-renders when the
  // share state actually changes.
  const shortDesignUrlValue = useMemo(
    () => ({ shareUrl, shortUrl, ensureShortUrl }),
    [shareUrl, shortUrl, ensureShortUrl]
  );
  const { favoriteDesigns, addFavoriteDesign, removeFavoriteDesign } = useFavoriteDesigns();

  const getFavoriteText = useCallback(
    (candidateUrl?: string) => {
      const designs = Array.isArray(favoriteDesigns) ? favoriteDesigns : [];

      if (designs.some((design: any) => design?.shareUrl === (candidateUrl ?? shareUrl ?? 'zzz'))) {
        return 'Remove From My Favorites';
      }
      return 'Add To My Favorites';
    },
    [favoriteDesigns, shareUrl]
  );

  const favoriteText = getFavoriteText();
  const a2aScriptState = useA2AScript();

  const productSeries = useCallback(() => {
    return props.fields?.product?.fields?.productSeries?.fields?.productTypeName?.value;
  }, [props.fields?.product?.fields?.productSeries?.fields?.productTypeName?.value]);

  const productCategory = useCallback(() => {
    return props.fields?.product?.fields?.productName?.value;
  }, [props.fields?.product?.fields?.productName?.value]);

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

  const a2aSubjectText = useCallback(() => {
    return (
      'Check out this ' + productSeries() + ' ' + productCategory() + ' from Andersen Windows.'
    );
  }, [productCategory, productSeries]);

  const a2aBodyText = useCallback(() => {
    return (
      'Here is a ' +
      productSeries() +
      ' ' +
      productCategory() +
      ' that I designed on AndersenWindows.com.'
    );
  }, [productCategory, productSeries]);

  useEffect(() => {
    if (globalThis.a2a_config) {
      globalThis.a2a_config.onclick = 1;
      globalThis.a2a_config.num_services = 8;
      globalThis.a2a_config.exclude_services = shareServicesToExclude;
      globalThis.a2a_config.templates = globalThis.a2a_config.templates ?? {};
      globalThis.a2a_config.callbacks = globalThis.a2a_config.callbacks ?? [];

      // Registered per effect run, so the entry is spliced back out on
      // cleanup — otherwise the global callback array grows unbounded and
      // every stale closure keeps the previous render alive.
      const shareCallback = {
        share: () => {
          // The short URL is finalized before the menu initializes; this is a
          // cached no-op kept as a safety net.
          void ensureShortUrl().catch((error: unknown) => {
            if (!isAbortError(error)) {
              console.error('[DesignSpecs] Failed to shorten design share URL', error);
            }
          });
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
  }, [a2aScriptState, a2aBodyText, a2aSubjectText, ensureShortUrl]);

  const favoriteDesign = () => {
    const design = {
      url: window.location.href,
      seriesCategory: productCategory(),
      interiorImage: viewModel?._interiorImage,
      exteriorImage: viewModel?._exteriorImage,
      selections: viewModel?._selectedOptions,
      // Store the canonical share API URL, not a vendor short link, so
      // favorites stay forward-friendly.
      shareUrl,
      productDetailUrl: props.fields?.productDetailLink?.value.href,
      findADealerUrl: props.fields?.findADealerLink?.value.href,
      createdDate: new Date().toISOString(),
    } as any;

    const existing = (Array.isArray(favoriteDesigns) ? favoriteDesigns : []).find(
      (d: any) => d?.shareUrl === (shareUrl || 'zzz')
    );
    if (existing) {
      if (typeof removeFavoriteDesign === 'function') {
        (removeFavoriteDesign as (createdDate: string) => void)(existing.createdDate);
      }
    } else if (typeof addFavoriteDesign === 'function') {
      (addFavoriteDesign as (design: any) => void)(design);
    }

    const storageEvent = new StorageEvent('storage', {
      key: 'aw_favoritedesigns',
      newValue: JSON.stringify(favoriteDesigns),
    });
    window.dispatchEvent(storageEvent);
  };

  const handleDesignRequestQuoteModalClose = () => {
    modalRef?.current?.classList.add(theme.designSummary.containerHidden);
  };

  return (
    <>
      {props.fields?.favoritesLink && (
        <div className={theme.favoriteContainer}>
          <button
            type="button"
            className={theme.favoriteLink + ' link-button'}
            onClick={favoriteDesign}
            ref={favoritesButton}
            data-product-id={viewModel?.product?.productId}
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
      <div className={theme.attributeOption}>
        <div className={theme.tableWrapper}>
          <div className={theme.headerWrapper}>
            <p className={`${theme.summaryHeader} ${theme.earmark}`}>All of your window details</p>
            <div className={theme.linkContainer}>
              <div className={theme.linkContainerLeft}>
                <ul className={theme.subMenu}>
                  <li className={theme.subMenuListItem}>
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
                        <SvgIcon icon="share" className="mr-[2px]"></SvgIcon>
                      )}
                      Share My Design
                    </a>
                    {/*<!-- AddToAny END -->*/}
                  </li>
                  <li className={theme.subMenuListItem}>
                    <button
                      type="button"
                      className={theme.subMenuListLink + ' link-button'}
                      onClick={() => {
                        window.print();
                      }}
                    >
                      Print
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>
          <table className={theme.table}>
            <tbody>
              {selectedOptions?.map((option: any, index: number) => (
                <tr key={`${option?.title}-${index}`} className={theme.trow}>
                  <td className={theme.tdAsset}>{option.title}</td>
                  <td className={theme.tdValue}>{option.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
            <SvgIcon
              icon="close"
              size="24"
              className={theme.designSummary.closeButtonIcon}
            ></SvgIcon>
          </button>
          <ShortDesignUrlContext value={shortDesignUrlValue}>{placeholder}</ShortDesignUrlContext>
        </div>
      </div>
    </>
  );
};

SummaryAttribute.nameString = 'SummaryAttribute';

export default SummaryAttribute;
