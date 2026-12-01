import type { MetadataRoute } from 'next'

// App instalable. iOS toma el icono apple-touch-icon definido en app/layout.tsx;
// Android y escritorio usan los PNG de marca disponibles en public/.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'NEXUS News',
    short_name: 'NEXUS',
    description: 'Noticias deportivas, partidos en directo, análisis y datos de Colombia y el mundo.',
    id: '/?app=nexus',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0B0D0F',
    theme_color: '#0B0D0F',
    lang: 'es-CO',
    categories: ['sports', 'news'],
    icons: [
      { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
    shortcuts: [
      { name: 'Partidos', url: '/deportes/futbol?view=matches', icons: [{ src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' }] },
      { name: 'Tablas', url: '/deportes/futbol/tabla', icons: [{ src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' }] },
    ],
  }
}
