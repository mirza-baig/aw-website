import { SiteResolver } from '@sitecore-content-sdk/nextjs';
import environment from 'lib/environment';
import { releaseRobotsVercelProductionCheck } from 'lib/feature-flags/flags';
import { AWGraphQLRobotsService } from 'lib/robots/aw-graphql-robots-service';
import sitecoreClient from 'lib/sitecore-client';
import { getHostNameFromRequest } from 'lib/utils/nextjs-utils/get-host-name-from-request';
import { NextRequest } from 'next/server';

import sites from '.sitecore/sites.json';

const DISALLOW = 'User-agent: *\nDisallow: /';

export async function GET(req: NextRequest): Promise<Response> {
  const headers = { 'Content-Type': 'text/plain' };

  // Gate the vercel production check behind a feature flag in case the vercel
  // environment code is not what was documented.
  let useVercelProductionCheck = false;
  try {
    useVercelProductionCheck = await releaseRobotsVercelProductionCheck();
  } catch (error) {
    console.warn('Failed to resolve robots.txt Vercel production check feature flag', error);
  }

  // Get hostname to check for deploy.  Since staging is a 'true' production site just with the deploy hostname prefix,
  // the traditional VERCEL_ENV check would not correctly identify it as a non-production site.
  const hostName = getHostNameFromRequest(req).toLowerCase();
  const isDeploySite = hostName.startsWith('www.deploy.') || hostName.startsWith('preview.deploy.');
  const isMetalocatorSite = hostName.startsWith('aw-metalocator.andersen-corporation.vercel.app');

  // Disallow robots in lower environments and preview sites
  const isProductionWww =
    environment.isProduction() &&
    environment.isWww() &&
    (!useVercelProductionCheck || !isDeploySite) &&
    !isMetalocatorSite;
  if (!isProductionWww) {
    return new Response(DISALLOW, { headers });
  }

  // Resolve site based on hostname
  const siteResolver = new SiteResolver(sites);
  const site = siteResolver.getByHost(hostName);

  // create robots graphql service
  const robotsService = new AWGraphQLRobotsService({
    sitecoreClient,
    siteName: site.name,
  });

  const robotsResult = await robotsService.fetchRobots();

  return new Response(robotsResult, { headers });
}
