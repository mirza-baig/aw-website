/**
 * POST /api/revalidate — Sitecore webhook (Experience Edge / Content Operations) endpoint.
 * Also accepts ad-hoc `tags[]` (`sc:`-prefixed strings or bare item IDs). See SDK
 * `createSitecoreRevalidateRouteHandler` for the full payload contract.
 *
 * Dictionary tags are derived from `.sitecore/sites.json` (includes the default site from `generateSites`).
 */
import type { SiteInfo } from '@sitecore-content-sdk/nextjs';
import { createSitecoreRevalidateRouteHandler } from '@sitecore-content-sdk/nextjs/route-handler';
import scConfig from 'sitecore.config';

import sites from '.sitecore/sites.json';
import { NextRequest } from 'next/server';
import config from 'aw.config';

const { POST: scPOST } = createSitecoreRevalidateRouteHandler({
  defaultLocale: scConfig.defaultLanguage,
  sites: sites as SiteInfo[],
});

type RevalidatePayload = {
  invocation_id: string;
  continues: boolean;
  updates?: {
    identifier: string;
    entity_definition: string;
    operation: string;
    entity_culture: string;
  }[];
};

export async function POST(request: NextRequest) {
  let body: RevalidatePayload | null = null;

  try {
    body = (await request.clone().json()) as RevalidatePayload;
  } catch {
    console.log('***** Request body is not valid JSON *****');
  }

  // Validate secret
  const scRevalidateSecret = request.headers.get('x-revalidate-secret');

  const isSecretValid =
  scRevalidateSecret &&
  scRevalidateSecret === config.revalidation.secret;

  if (!isSecretValid) {
    const errorType = scRevalidateSecret ? 'Invalid' : 'Missing';
    console.error(`[REVALIDATE] ${errorType} x-revalidate-secret header`);

    return new Response('Unauthorized', {
      status: 401,
    });
  }

  console.log('====================================');
  console.log('Revalidate request - Incoming Payload');
  console.log('Timestamp:', new Date().toISOString());
  console.log('Headers:');
  console.log(
    JSON.stringify(
      Object.fromEntries(request.headers.entries()),
      null,
      2
    )
  );
  console.log('Payload:', JSON.stringify(body, null, 2));
  body?.updates?.forEach((update: any) => {
  const id = update.identifier;

  const formattedId =
    `${id.slice(0,8)}-${id.slice(8,12)}-${id.slice(12,16)}-${id.slice(16,20)}-${id.slice(20)}`;

  console.log(
    `[REVALIDATE] ${update.operation} ${update.entity_definition} ${formattedId}`
  );
});
  console.log('====================================');
  const response = await scPOST(request);

  console.log(`[REVALIDATE] Status: ${response.status}`);
  console.log(`[REVALIDATE] Body: ${await response.clone().text()}`);

  return response;
}
