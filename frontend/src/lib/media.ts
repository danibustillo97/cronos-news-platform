// Las imágenes reales del portal vienen de decenas de dominios de scraping
// distintos (ver next.config.ts -- solo tiene whitelisteados unos pocos
// sitios de deportes). Pasarlas por el proxy same-origin existente
// (/api/proxy-image, ya usado por Content Studio) deja usar next/image de
// verdad (object-fit, sizes, responsive, sin deformar/cortar) sin tener
// que whitelistear cada dominio nuevo cada vez que aparece una fuente.
export function proxiedImage(url: string | null | undefined): string | null {
  if (!url) return null
  if (url.startsWith('/api/proxy-image')) return url
  if (url.startsWith('/')) return url // asset local, no hace falta proxy
  return `/api/proxy-image?url=${encodeURIComponent(url)}`
}

/**
 * Fuente para mostrar una imagen sin "doble salto": las de nuestro
 * almacenamiento de Supabase van directo (sin proxy ni optimizador, ya
 * vienen comprimidas); las de terceros siguen por el proxy same-origin.
 */
export function imageSource(url: string | null | undefined): { src: string; direct: boolean } | null {
  if (!url) return null
  if (url.startsWith('/')) return { src: url, direct: true }
  try {
    const u = new URL(url)
    const supa = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host : null
    if (u.protocol === 'https:' && ((supa && u.host === supa) || u.host.endsWith('.supabase.co')) && u.pathname.startsWith('/storage/v1/object/public/')) {
      return { src: u.toString(), direct: true }
    }
  } catch {
    return null
  }
  const proxied = proxiedImage(url)
  return proxied ? { src: proxied, direct: false } : null
}


/**
 * Public article imagery must be a NEXUS-owned/local asset. A third-party
 * image URL is not a reuse licence; do not proxy or expose it in article
 * HTML, Open Graph, or NewsArticle structured data until its rights are
 * explicitly cleared and the asset is stored with provenance.
 */
export function safeEditorialImageUrl(url: string | null | undefined): string | null {
  if (!url) return null
  if (url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/api/')) return url
  try {
    const parsed = new URL(url)
    const configuredHost = process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host
      : null
    const allowedHosts = new Set([
      'mxvdnfaeqjifnxqmxbri.supabase.co',
      ...(configuredHost ? [configuredHost] : []),
    ])
    if (
      parsed.protocol === 'https:' &&
      allowedHosts.has(parsed.host) &&
      parsed.pathname.startsWith('/storage/v1/object/public/media/articles/')
    ) {
      return parsed.toString()
    }
  } catch {
    return null
  }
  return null
}
