import type { Metadata } from 'next'
import './globals.css'
import './reveal.css'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { Loader } from '@/components/layout/Loader'
import { SiteChrome } from '@/components/layout/SiteChrome'
import { RevealInit } from '@/components/layout/RevealInit'

/** Google Tag Manager container */
const GTM_ID = 'GTM-PCSRVMFC'

/**
 * Favicons for each system theme. `favicon_light` is the darker mark for light browser UIs and
 * `favicon_dark` the pale mark for dark ones. The browser picks by `prefers-color-scheme`, so a
 * change of system theme swaps the icon live. The same set of files exists for both folders.
 */
const faviconSet = (theme: 'light' | 'dark') => {
  const dir = `/favicon/favicon_${theme}`
  const media = `(prefers-color-scheme: ${theme})`
  return [
    { url: `${dir}/favicon-16x16.png`, sizes: '16x16', type: 'image/png', media },
    { url: `${dir}/favicon-32x32.png`, sizes: '32x32', type: 'image/png', media },
    { url: `${dir}/favicon.ico`, sizes: '48x48', type: 'image/x-icon', media },
  ]
}

export const metadata: Metadata = {
  icons: {
    icon: [...faviconSet('light'), ...faviconSet('dark')],
    // Home-screen icons can't change with the theme, so they use the light-theme (darker) mark
    apple: [{ url: '/favicon/favicon_light/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  title: 'Gazi Taufiq — Product Designer | UI Engineer',
  description:
    'Product designer working in B2B SaaS (Hospitality) with a Masters from NID, shipping semantic HTML/CSS/JS years before AI coding.',
  openGraph: {
    title: 'Gazi Taufiq — Product Designer | UI Engineer',
    description:
      'Product designer working in B2B SaaS (Hospitality) with a Masters from NID.',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    // suppressHydrationWarning: the inline script below adds a class to <html> before React hydrates
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Google Tag Manager: the standard loader, as the first of this layout's own <head> tags.
            One inline script sets up dataLayer and then adds gtm.js, so the order is guaranteed.
            The root layout wraps every page, including /apps/. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());(function(w,d,s,l,i){w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`,
          }}
        />
        <link rel="stylesheet" href="https://use.typekit.net/wsu5vat.css" />
        {/* Repeat visits (same tab session): hide the loader before first paint */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(sessionStorage.getItem('loaderSeen')||location.pathname.indexOf('/apps/')===0)document.documentElement.classList.add('loader-seen')}catch(e){}",
          }}
        />
        {/* Reveal animations: hide the starting state only once this runs (never with reduced motion).
            If the page scripts never start, show everything after 8 seconds. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var h=document.documentElement;if(!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){h.classList.add('js-reveal');setTimeout(function(){if(!h.classList.contains('reveal-ready'))h.classList.remove('js-reveal')},8000)}}catch(e){}",
          }}
        />
        {/* No JS: never show a loader that can't finish */}
        <noscript>
          <style>{'.site-loader{display:none}html{overflow:auto!important}'}</style>
        </noscript>
      </head>
      <body>
        <RevealInit />
        <SiteChrome loader={<Loader />} navbar={<Navbar />} footer={<Footer />}>
          {children}
        </SiteChrome>
      </body>
    </html>
  )
}
