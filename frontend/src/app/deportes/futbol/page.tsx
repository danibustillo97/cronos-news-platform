import type { Metadata } from 'next'
import Link from 'next/link'
import FutbolClient from './FutbolClient'
import { getHomeNews } from '@/lib/homeData'
import { isSportsCategory } from '@/lib/newsCategory'

export const metadata: Metadata = {
  title: 'Fútbol colombiano e internacional: noticias y resultados',
  description: 'Noticias de fútbol colombiano, Liga BetPlay, Selección Colombia y ligas internacionales. Consulta partidos, resultados y tablas en NEXUS News.',
  alternates: { canonical: '/deportes/futbol' },
}

export default async function FutbolPage() {
  const allNews = await getHomeNews()
  const latestNews = (allNews ?? []).filter((item) => isSportsCategory(item.category)).slice(0, 8)
  const seoIntro = (
    <header className="mt-2 mb-6 max-w-4xl">
      <p className="mb-2 text-[11px] font-black uppercase tracking-[0.18em] text-[var(--nx-accent-text)]">NEXUS / Fútbol</p>
      <h1 className="text-3xl font-black tracking-tight">Fútbol colombiano e internacional</h1>
      <p className="mt-3 text-sm leading-relaxed opacity-75">
        La Liga BetPlay, los clubes del país y la Selección Colombia tienen un lugar central en nuestra cobertura.
        También seguimos las principales ligas y copas internacionales para conectar lo que pasa en Colombia
        con las historias del fútbol mundial.
      </p>
      <p className="mt-3 text-sm leading-relaxed opacity-75">
        Aquí puedes seguir la actualidad, consultar partidos y resultados, revisar las tablas de posiciones
        y encontrar contexto sobre equipos y futbolistas. La idea no es repetir el marcador: es explicar qué
        significa para la competición y qué preguntas deja para la siguiente jornada.
      </p>
      <nav aria-label="Herramientas de fútbol" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold">
        <Link href="/deportes/futbol/tabla" className="text-[var(--nx-accent-text)] hover:underline">Tabla de posiciones Liga BetPlay</Link>
        <Link href="/jugadores" className="text-[var(--nx-accent-text)] hover:underline">Estadísticas de jugadores</Link>
        <Link href="/encuestas" className="text-[var(--nx-accent-text)] hover:underline">Debates de fútbol</Link>
      </nav>
      {latestNews.length > 0 && (
        <section className="mt-8 border-t border-white/10 pt-6" aria-labelledby="futbol-ultimas-noticias">
          <h2 id="futbol-ultimas-noticias" className="text-lg font-bold">Últimas noticias de fútbol</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {latestNews.map((item) => (
              <li key={item.id}>
                <Link href={`/noticia/${item.slug}`} className="text-sm font-semibold hover:text-[var(--nx-accent-text)] hover:underline">
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </header>
  )
  return <FutbolClient seoIntro={seoIntro} />
}
