'use client';

import config from 'aw.config';
import { useRenoworks } from 'components/tool/DesignTool/helpers/js/renoworks-context';
import { ShortDesignUrlContext } from 'components/tool/DesignTool/helpers/ShortDesignUrlContext';
import { useVisualizationReferral } from 'lib/renoworks/visualization-referral-context';
import { useContext } from 'react';

import { RequestQuoteClient } from './RequestQuoteClient';
import { Sitecore } from '.sitecore/AndersenWindows.model';

type RequestQuoteClientProps = {
  fields: Sitecore.Forms.Custom.RequestAQuote.RequestAQuote['fields'];
  cardsPlaceholders?: Record<string, React.ReactNode>;
  params?: Record<string, string>;
};

export function FormWrapper(props: Readonly<RequestQuoteClientProps>) {
  const { product, visualizerUrl } = useRenoworks();
  const { shareUrl, shortUrl, ensureShortUrl } = useContext(ShortDesignUrlContext);
  const referral = useVisualizationReferral();

  const _injectedFields = {
    // Canonical share API URL; also the fallback when shortening is disabled
    // or fails.
    DESIGNSPECS: shareUrl,
    DESIGNTOOLSERIES: product?.renoworksKey,
  };
  const enhancedProps = {
    ...(props ?? {}),
    fields: {
      ...(props?.fields ?? {}),
      _injectedFields,
      // When enabled (default), resolve the short URL at submit time — reusing
      // the one minted when the share menu was opened, or minting one now —
      // and send it as DESIGNSPECS. Falls back to the canonical share URL if
      // shortening fails, so the lead always carries a working link.
      resolveDesignSpecsUrl: config.linkShortener.raqShortUrl
        ? async () => (await ensureShortUrl()) || shortUrl || shareUrl
        : undefined,
      renoworksVisualizerUrl: visualizerUrl,
      visualizationReferral: referral,
      params: props?.params,
    },
  };

  return <RequestQuoteClient {...enhancedProps} />;
}
