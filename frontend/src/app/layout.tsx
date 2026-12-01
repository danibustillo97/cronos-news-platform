import './globals.css'
import type { Metadata, Viewport } from 'next'
import AppLayoutClient from './AppLayoutClient'
import { apiUrl } from '@/studio/lab/api-client'
import { jsonLdScript } from '@/lib/jsonLd'

// Site title/description/keywords are editable from /admin (AdminSeoTags,
// backed by GET/PUT /api/settings/seo) -- these constants are ONLY the
// fallback used if that fetch fails, so a backend outage never breaks the
// site's <head>. They must never drift into being treated as the source
// of truth again; the real values live in Supabase's `site_settings` row.
const FALLBACK_SEO = {
  title: 'NEXUS News | Fútbol colombiano, Liga BetPlay y actualidad',
  description: 'Noticias de fútbol colombiano e internacional, Liga BetPlay, partidos y resultados. Actualidad con datos, contexto y debate para el hincha.',
  keywords: ['fútbol colombiano', 'Liga BetPlay', 'noticias de fútbol', 'partidos', 'resultados', 'tabla de posiciones'],
}

const NEWS_ORGANIZATION = {
  '@context': 'https://schema.org',
  '@type': 'NewsMediaOrganization',
  '@id': 'https://www.nexusnews.info/#organization',
  name: 'NEXUS News',
  url: 'https://www.nexusnews.info',
  logo: 'https://www.nexusnews.info/brand/nexus-symbol.svg',
  founder: {
    '@type': 'Person',
    name: 'Danilo Bustillo',
    url: 'https://www.nexusnews.info/equipo/danilo-bustillo',
  },
  publishingPrinciples: 'https://www.nexusnews.info/about#principios-editoriales',
  correctionsPolicy: 'https://www.nexusnews.info/corrections',
}

async function getSeoSettings(): Promise<{ title: string; description: string; keywords: string[] }> {
  try {
    if (!process.env.NEXT_PUBLIC_API_BASE_URL && !process.env.BACKEND_PUBLIC_URL) {
      return FALLBACK_SEO
    }
    const res = await fetch(apiUrl('/api/settings/seo'), {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return FALLBACK_SEO
    const data = await res.json()
    return { title: data.siteTitle, description: data.metaDescription, keywords: data.keywords }
  } catch {
    return FALLBACK_SEO
  }
}

// App instalable: color de la barra del sistema y zona segura (muesca) en iOS/Android.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0B0D0F',
}

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings()
  return {
    metadataBase: new URL('https://www.nexusnews.info'),
    // Canonical URLs belong to their route. A root-level '/' canonical is inherited
    // by child routes in Next.js and incorrectly tells Google every route as the homepage.
    title: {
      default: seo.title,
      template: '%s | Nexus News'
    },
    description: seo.description,
    keywords: seo.keywords,
    authors: [{ name: 'Nexus News Team' }],
    creator: 'Nexus News',
    publisher: 'Nexus News',
    openGraph: {
      type: 'website',
      locale: 'es_CO',
      url: 'https://www.nexusnews.info',
      title: seo.title,
      description: seo.description,
      siteName: 'Nexus News',
      images: [
        {
          url: '/opengraph-image',
          width: 1200,
          height: 630,
          alt: 'NEXUS News: fútbol con contexto, datos y debate',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Nexus News | Noticias Deportivas',
      description: seo.description,
      images: ['/opengraph-image'],
    },
    applicationName: 'NEXUS News',
    appleWebApp: { capable: true, title: 'NEXUS News', statusBarStyle: 'black-translucent' },
    icons: {
      icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
      // Use the existing NEXUS-branded 180px Apple touch icon. The previous
      // /apple-icon.png path did not match an asset in public/.
      apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    },
    formatDetection: { telephone: false },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" data-scroll-behavior="smooth">
      {/* Browser extensions (e.g. ColorZilla's cz-shortcut-listen) inject attributes on <body> before hydration. */}
      <body suppressHydrationWarning className="bg-neutral-950 text-white selection:bg-yellow-400 selection:text-black overflow-x-hidden max-w-full">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScript(NEWS_ORGANIZATION) }}
        />
        <AppLayoutClient>{children}</AppLayoutClient>
      </body>
    </html>
  )
}
