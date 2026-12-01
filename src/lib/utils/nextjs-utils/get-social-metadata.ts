import type { ImageField } from '@sitecore-content-sdk/nextjs';
import { isNullOrWhitespace } from 'lib/utils/string-utils/is-null-or-whitespace';
import type { Metadata } from 'next';

type TextField = { value?: string | null };
type LinkField = { value?: { href?: string | null } | null };

type SocialMetadataFields = {
  pageTitle?: TextField;
  pageMetaDescription?: TextField;
  openGraphTitle?: TextField;
  openGraphDescription?: TextField;
  openGraphSiteName?: TextField;
  openGraphType?: TextField;
  openGraphUrl?: LinkField;
  openGraphImage?: ImageField;
  primaryImage?: ImageField;
  featuredImage?: ImageField;
  primaryImageMobile?: ImageField;
};

type SocialMetadataOptions = {
  canonicalUrl: string;
  canonicalHostName?: string;
};

type OpenGraphImage = { url: string; width?: number; height?: number; alt?: string };

const toNumber = (value: unknown): number | undefined => {
  let parsed: number | undefined;
  if (typeof value === 'number') {
    parsed = value;
  } else if (typeof value === 'string') {
    parsed = Number.parseInt(value, 10);
  }
  return parsed !== undefined && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
};

/** Resolves relative (`/-/media/...`) and protocol-relative (`//cdn/...`) URLs against the site origin. */
const toAbsoluteUrl = (src: string, origin?: string): string => {
  try {
    return new URL(src, origin).href;
  } catch {
    return src;
  }
};

const toOpenGraphImage = (
  field: ImageField | undefined,
  origin?: string
): OpenGraphImage | undefined => {
  const src = field?.value?.src;
  if (isNullOrWhitespace(src)) {
    return undefined;
  }
  const alt = field?.value?.alt;
  return {
    url: toAbsoluteUrl(src, origin),
    width: toNumber(field?.value?.width),
    height: toNumber(field?.value?.height),
    alt: typeof alt === 'string' && !isNullOrWhitespace(alt) ? alt : undefined,
  };
};

const firstNonEmpty = (...values: (string | undefined | null)[]): string | undefined =>
  values.find((value) => !isNullOrWhitespace(value)) ?? undefined;

/**
 * Builds Open Graph metadata from the AW page fields.
 * Image precedence: OG Image -- Primary Image -- Featured Image -- Primary Image Mobile.
 */
export function getSocialMetadata(
  fields: SocialMetadataFields | undefined,
  { canonicalUrl, canonicalHostName }: SocialMetadataOptions
): Pick<Metadata, 'description' | 'openGraph' | 'twitter'> {
  const image = [
    fields?.openGraphImage,
    fields?.primaryImage,
    fields?.featuredImage,
    fields?.primaryImageMobile,
  ]
    .map((field) => toOpenGraphImage(field, canonicalHostName))
    .find((value) => value !== undefined);

  const pageDescription = firstNonEmpty(fields?.pageMetaDescription?.value);
  const title = firstNonEmpty(fields?.openGraphTitle?.value, fields?.pageTitle?.value);
  const description = firstNonEmpty(fields?.openGraphDescription?.value, pageDescription);
  const url = firstNonEmpty(fields?.openGraphUrl?.value?.href, canonicalUrl);
  const siteName = firstNonEmpty(fields?.openGraphSiteName?.value);
  const type = firstNonEmpty(fields?.openGraphType?.value);

  return {
    ...(pageDescription && { description: pageDescription }),
    openGraph: {
      ...(title && { title }),
      ...(description && { description }),
      ...(url && { url }),
      ...(siteName && { siteName }),
      type: type?.toLowerCase() === 'article' ? 'article' : 'website',
      ...(image && { images: [image] }),
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      ...(title && { title }),
      ...(description && { description }),
      ...(image && { images: [image.url] }),
    },
  };
}
