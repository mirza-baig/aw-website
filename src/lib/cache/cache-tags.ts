// src/lib/cache/cache-tags.ts

export const CacheTags = {
  Bazaarvoice: 'bazaarvoice',
  BazaarvoiceProduct: (id: string) => `bazaarvoice:${id}`,
  FeatureFlag: 'featureflag',
  FeatureFlagByName: (name: string) => `featureflag:${name}`,
  Year: 'year',
};
