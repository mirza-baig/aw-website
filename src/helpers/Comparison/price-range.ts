export const PRICE_RANGE_RE = /^\$([\d,]+(?:\.\d+)?)\s*[-–—]\s*\$([\d,]+(?:\.\d+)?)$/;

export const isPriceRange = (value: string): boolean =>
  PRICE_RANGE_RE.test(value.replaceAll(/<[^<>]*>/g, '').trim());
