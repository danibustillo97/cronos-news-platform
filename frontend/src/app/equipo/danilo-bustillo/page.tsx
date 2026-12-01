import type { Metadata } from 'next'
import Link from 'next/link'
import { jsonLdScript } from '@/lib/jsonLd'

export const metadata: Metadata = {
  title: 'Danilo Bustillo, fundador y director editorial',
  description: 'Conoce a Danilo Bustillo, fundador y director editorial de NEXUS News, medio digital deportivo enfocado en Colombia y Latinoamérica.',
  alternates: { canonical: '/equipo/danilo-bustillo' },
}

export default function DaniloBustilloPage() {
  const profileJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: 'Danilo Bustillo',
      jobTitle: 'Fundador y director editorial',
      worksFor: {
        '@type': 'NewsMediaOrganization',
        '@id': 'https://www.nexusnews.info/#organization',
        name: 'NEXUS News',
      },
      url: 'https://www.nexusnews.info/equipo/danilo-bustillo',
    },
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(profileJsonLd) }} />
      <main className="mx-auto max-w-3xl px-6 py-16 text-neutral-200 sm:py-20">
      <p className="mb-3 text-[11px] font-black uppercase tracking-[0.18em] text-[#FACC15]">NEXUS / Equipo editorial</p>
      <h1 className="mb-3 text-3xl font-black tracking-tight text-white sm:text-4xl">Danilo Bustillo</h1>
      <p className="text-lg font-semibold text-[#FACC15]">Fundador y director editorial de NEXUS News</p>

      <section className="mt-8 space-y-4 leading-relaxed text-neutral-300">
        <p>
          Danilo Bustillo fundó NEXUS News y está a cargo de su dirección editorial.
          Su responsabilidad dentro del proyecto es orientar la cobertura deportiva,
          supervisar los criterios de publicación y promover estándares de precisión,
          atribución y corrección.
        </p>
        <p>
          NEXUS News es un medio digital deportivo independiente en español, con foco
          en el fútbol colombiano y cobertura de competiciones internacionales para
          lectores de Colombia y Latinoamérica.
        </p>
        <p>
          Esta ficha identifica la responsabilidad editorial del proyecto. No representa
          una afirmación de título profesional o tarjeta de periodista.
        </p>
      </section>

      <section className="mt-10 border-t border-white/10 pt-8">
        <h2 className="text-xl font-bold text-white">Criterios y responsabilidad</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-neutral-300">
          <li>Separar hechos confirmados, reportes atribuidos y análisis editorial.</li>
          <li>Identificar las fuentes que respaldan las afirmaciones relevantes.</li>
          <li>Corregir con claridad los errores factuales detectados.</li>
          <li>Evitar presentar rumores, proyecciones o datos no verificados como hechos.</li>
        </ul>
      </section>

      <nav className="mt-10 flex flex-wrap gap-5 border-t border-white/10 pt-6 text-sm font-semibold">
        <Link href="/about" className="text-[#FACC15] hover:underline">Sobre NEXUS</Link>
        <Link href="/corrections" className="text-[#FACC15] hover:underline">Política de correcciones</Link>
        <Link href="/privacy" className="text-[#FACC15] hover:underline">Privacidad y contacto</Link>
      </nav>
      </main>
    </>
  )
}
