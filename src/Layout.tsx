import { JSX } from 'react';
import { AppPlaceholder, DesignLibraryApp, Field, Page } from '@sitecore-content-sdk/nextjs';
import awClientConfig from 'aw.config';
import { BeforeAfterScript } from 'helpers/BeforeAfterScripts/BeforeAfterScripts';
import { GoogleTagManagerEvents } from 'helpers/GoogleTagManager/GoogleTagManagerEvents';
import { GoogleTagManagerScript } from 'helpers/GoogleTagManager/GoogleTagManagerScript';
import { PageSchemaOrg } from 'helpers/SchemaOrg/PageSchemaOrg';
import { SkipLink } from 'helpers/SkipLink/SkipLink';
import { TrustArcScript } from 'helpers/TrustArcScript/TrustArcScript';
import { TypeKit } from 'helpers/TypeKit/TypeKit';
import { ApmErrorBoundary } from 'lib/apm/apm-error-boundary';
import { AppInsightsClient } from 'lib/apm/appinsights-client';
import { SourcingCookies } from 'lib/sourcing-cookies/sourcing-cookies';
import { WebsiteContextProvider } from 'lib/website/WebsiteContext';
import Scripts from 'src/Scripts';
import SitecoreStyles from 'components/content-sdk/SitecoreStyles';
import componentMap from '.sitecore/component-map';
import classNames from 'classnames';
import { WebsiteStaticState } from 'lib/website/website-state';
import { DemoFeatureFlag } from 'lib/feature-flags/DemoFeatureFlag';
import { SchemaOrgGraph } from 'lib/schema-org-graph/SchemaOrgGraph';
import { AbandonRouteTracker } from 'helpers/Personalize/AbandonRouteTracker';
import { SetFeatureFlags } from 'lib/feature-flags/SetFeatureFlags';

interface LayoutProps {
  page: Page;
  websiteStaticState: WebsiteStaticState;
};

export interface RouteFields {
  [key: string]: unknown;
  Title?: Field;
}

const Layout = ({ page, websiteStaticState }: LayoutProps): JSX.Element => {
  const { layout, mode } = page;
  const { route } = layout.sitecore;
  const mainClassPageEditing = mode.isEditing ? 'editing-mode' : 'prod-mode';
  const { siteInfo } = websiteStaticState;
  const gtmId = typeof siteInfo?.gtm_id === 'string' ? siteInfo.gtm_id.trim() : undefined;
  const gtmAuth = typeof siteInfo?.gtm_auth === 'string' ? siteInfo.gtm_auth : undefined;
  const gtmPreview =
    typeof siteInfo?.gtm_environment === 'string' ? siteInfo.gtm_environment : undefined;

  const initialDynamicState = {
    isGenericModalOpen: false,
    selectedModalId: '',
    prevFocusedElementRef: null,
    bannerList: {
      mobileBannerList: [],
      desktopBannerList: [],
    },
    favoriteProducts: [],
  };

  return (
    <AppInsightsClient
      connectionString={awClientConfig.applicationInsights.connectionString}
      roleName={awClientConfig.app.application}
      roleInstance={awClientConfig.app.environment}
      additionalProperties={{
        'sitecore.siteName': websiteStaticState.siteInfo?.name ?? 'unknown',
        'app.name': awClientConfig.app.application,
        'app.environment': awClientConfig.app.environment,
        'app.role': awClientConfig.app.role,
      }}
    >
      <SchemaOrgGraph page={page} websiteStaticState={websiteStaticState} />
      <SetFeatureFlags values={websiteStaticState.featureFlags} />
      <ApmErrorBoundary disableSuspense={true}>
        <Scripts />
        <SitecoreStyles layoutData={layout} />
        {/* root placeholder for the app, which we add components to using route data */}
        <div className={classNames(mainClassPageEditing, websiteStaticState.theme)}>
          {mode.isDesignLibrary ? (
            route && (
              <DesignLibraryApp
                page={page}
                rendering={route}
                componentMap={componentMap}
                loadServerImportMap={() => import('.sitecore/import-map.server')}
              />
            )
          ) : (
            <>
              <SkipLink />
              <WebsiteContextProvider
                initialDynamicState={initialDynamicState}
                staticState={websiteStaticState}
              >
                <SourcingCookies />
                {/* Legacy client-side TrustArc implementation: only used while the
                    server-side Auto-Block flag is off. When the flag is on, the
                    scripts are rendered server-side in the root layout's <head>. */}
                {!websiteStaticState.featureFlags.releaseTrustArcAutoBlock && <TrustArcScript />}
                {gtmId && (
                  <>
                    <GoogleTagManagerScript gtmId={gtmId} auth={gtmAuth} preview={gtmPreview} />
                    <GoogleTagManagerEvents page={page} websiteStaticState={websiteStaticState} />
                  </>
                )}
                <TypeKit />
                <BeforeAfterScript />
                <PageSchemaOrg />
                <AbandonRouteTracker />
                <header>
                  <div id="header">
                    {route && (
                      <AppPlaceholder
                        page={page}
                        componentMap={componentMap}
                        name="headless-header"
                        rendering={route}
                        passThroughComponentProps={{ websiteStaticState }}
                      />
                    )}
                  </div>
                </header>
                <main id="main" tabIndex={-1} role="main">
                  <div id="hero">
                    {route && (
                      <AppPlaceholder
                        page={page}
                        componentMap={componentMap}
                        name="headless-hero"
                        rendering={route}
                        passThroughComponentProps={{ websiteStaticState }}
                      />
                    )}
                  </div>
                  <div id="content">
                    {route && (
                      <AppPlaceholder
                        page={page}
                        componentMap={componentMap}
                        name="headless-main"
                        rendering={route}
                        passThroughComponentProps={{ websiteStaticState }}
                      />
                    )}
                  </div>
                </main>
                <footer>
                  <div id="footer">
                    {route && (
                      <AppPlaceholder
                        page={page}
                        componentMap={componentMap}
                        name="headless-footer"
                        rendering={route}
                        passThroughComponentProps={{ websiteStaticState }}
                      />
                    )}
                  </div>
                </footer>
              </WebsiteContextProvider>
            </>
          )}
        </div>
        <DemoFeatureFlag websiteStaticState={websiteStaticState} />
      </ApmErrorBoundary>
    </AppInsightsClient>
  );
};

export default Layout;
