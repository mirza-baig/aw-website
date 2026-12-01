import Script from 'next/script';

type GoogleTagManagerScriptProps = {
  gtmId: string;
  auth?: string;
  preview?: string;
};

export function GoogleTagManagerScript({
  gtmId,
  auth,
  preview,
}: Readonly<GoogleTagManagerScriptProps>) {
  const scriptUrl = new URL('https://www.googletagmanager.com/gtm.js');
  scriptUrl.searchParams.set('id', gtmId);

  if (auth) {
    scriptUrl.searchParams.set('gtm_auth', auth);
  }
  if (preview) {
    scriptUrl.searchParams.set('gtm_preview', preview);
    scriptUrl.searchParams.set('gtm_cookies_win', 'x');
  }

  return (
    <>
      <Script id="gtm-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });`}
      </Script>
      <Script id="gtm-script" src={scriptUrl.href} strategy="afterInteractive" />
    </>
  );
}
