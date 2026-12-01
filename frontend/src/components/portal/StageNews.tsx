'use client'

// Escenario -- modo noticias. Portada "cinema": la historia activa en un
// panel partido -- tipografía grande a un lado, la foto en su proporción
// real (3:2, nunca estirada ni recortada a franja) al otro -- y detrás, la
// misma foto desenfocada tiñe todo el escenario con sus colores.
//
// Las siguientes historias son una lista numerada (01–04) bajo el titular:
// rotan solas con una barra de avance; la rotación se pausa al pasar el
// cursor, al enfocar con teclado, cuando el escenario sale de pantalla, con
// el botón de pausa y siempre si el usuario pide menos movimiento. Pasar el
// cursor/enfocar una historia la pone en el escenario; un clic la abre.
//
// Teléfono: foto 3:2 completa arriba y el texto debajo (nunca texto sobre
// caras). El escenario es oscuro en ambos temas: es la pantalla principal.

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Clock, Pause, Play } from 'lucide-react'
import { proxiedImage } from '@/lib/media'
import { estimateReadMinutes } from '@/lib/readTime'
import { timeAgo } from '@/lib/feedComposer'
import type { NewsView } from '@/types/news'
import type { Match } from '@/types/sports'
import { StoryLink } from './StoryLink'
import { useNow } from './useNow'
import StageMatchSpine from './StageMatchSpine'

const ROTATE_MS = 7_000

function Photo({ story, priority, className = '', sizes }: { story: NewsView; priority: boolean; className?: string; sizes: string }) {
  const src = proxiedImage(story.image_url)
  if (!src) {
    return (
      <div className={`absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,#3a300a,#0A0A0A_70%)] ${className}`}>
        <span className="text-4xl font-black tracking-tight text-[#FACC15]/40">NEXUS</span>
      </div>
    )
  }
  return <Image src={src} alt={story.title} fill priority={priority} sizes={sizes} className={`object-cover ${className}`} />
}

const pad = (n: number) => String(n).padStart(2, '0')

export default function StageNews({
  stories, matches, onOpen,
}: {
  stories: NewsView[]
  matches: Match[]
  onOpen: (story: NewsView) => void
}) {
  const reduce = useReducedMotion() ?? false
  const now = useNow()
  const cameras = stories.slice(0, 4)
  const [active, setActive] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [inView, setInView] = useState(true)
  const [userPaused, setUserPaused] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  const rotating = cameras.length > 1 && !reduce
  const paused = !rotating || hovered || focused || !inView || userPaused

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const advance = useCallback(() => setActive((i) => (i + 1) % Math.max(1, cameras.length)), [cameras.length])

  const current = cameras[Math.min(active, cameras.length - 1)]
  if (!current) return null
  const readMinutes = estimateReadMinutes(current.content, current.excerpt)
  const kicker = current.category || 'Portada'
  const fade = reduce ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }

  return (
    <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div
        ref={rootRef}
        className="relative isolate overflow-hidden rounded-[24px] bg-[#07080c] text-white ring-1 ring-white/10 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.65)]"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false) }}
      >
        {/* Ambiente: la foto desenfocada tiñe el escenario con sus colores */}
        <AnimatePresence initial={false}>
          <motion.div key={`amb-${current.id}`} aria-hidden className="absolute inset-0 -z-10" {...fade} transition={{ duration: 0.9 }}>
            <Photo story={current} priority={false} sizes="400px" className="scale-125 opacity-70 blur-[70px] saturate-150" />
          </motion.div>
        </AnimatePresence>
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgba(7,8,12,0.94)_0%,rgba(7,8,12,0.82)_42%,rgba(7,8,12,0.45)_100%)]" />
        <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.07] [background-image:repeating-linear-gradient(115deg,#fff_0_1px,transparent_1px_14px)]" />

        <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          {/* Foto: proporción real 3:2, sin estirar */}
          <div className="relative lg:order-2 lg:p-5 lg:pl-0">
            <div className="relative aspect-[3/2] w-full overflow-hidden bg-neutral-900 lg:rounded-[18px] lg:shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] lg:ring-1 lg:ring-white/10">
              <AnimatePresence initial={false}>
                <motion.div
                  key={current.id}
                  className="absolute inset-0"
                  initial={reduce ? false : { opacity: 0, scale: 1.06 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduce ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  <Photo story={current} priority={active === 0} sizes="(max-width: 1024px) 100vw, 640px" />
                </motion.div>
              </AnimatePresence>
              <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold tabular-nums tracking-wider text-white backdrop-blur">
                {pad(active + 1)} <span className="text-white/50">/ {pad(cameras.length)}</span>
              </span>
            </div>
          </div>

          {/* Texto */}
          <div className="flex min-w-0 flex-col justify-between gap-6 p-5 sm:p-7 lg:order-1 lg:py-9 lg:pl-10 lg:pr-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.id}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.3 }}
              >
                <p className="mb-4 flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em]">
                  <span className="rounded-full bg-[#FACC15] px-2.5 py-1 text-black">{kicker}</span>
                  <span className="font-semibold normal-case tracking-normal text-white/65">{timeAgo(current.published_at, now)}</span>
                  {readMinutes > 0 && (
                    <span className="flex items-center gap-1 font-semibold normal-case tracking-normal text-white/65"><Clock size={12} aria-hidden="true" /> {readMinutes} min</span>
                  )}
                </p>
                <h2 className="text-balance text-[clamp(1.6rem,1.05rem+1.9vw,3rem)] font-black leading-[1.04] tracking-[-0.025em] line-clamp-4">
                  <StoryLink story={current} onOpen={onOpen} className="hover:underline hover:decoration-[#FACC15] hover:decoration-4 hover:underline-offset-[6px]">
                    {current.title}
                  </StoryLink>
                </h2>
                {current.excerpt && (
                  <p className="mt-4 max-w-[36rem] text-[15px] leading-relaxed text-white/75 line-clamp-3 max-sm:line-clamp-2">{current.excerpt}</p>
                )}
                <StoryLink
                  story={current}
                  onOpen={onOpen}
                  className="group mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-black transition hover:bg-[#FACC15]"
                >
                  Leer la historia <ArrowRight size={16} aria-hidden="true" className="transition group-hover:translate-x-0.5" />
                </StoryLink>
              </motion.div>
            </AnimatePresence>

            {/* Lo que sigue en portada: lista numerada con avance */}
            {cameras.length > 1 && (
              <nav aria-label="Historias de portada" className="flex items-end gap-2">
                <ol className="grid min-w-0 flex-1 gap-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  {cameras.map((story, index) => {
                    const isActive = index === active
                    return (
                      <li key={story.id} className="min-w-0">
                        <StoryLink
                          story={story}
                          onOpen={onOpen}
                          onMouseEnter={() => setActive(index)}
                          onFocus={() => setActive(index)}
                          ariaLabel={`${isActive ? 'En pantalla: ' : ''}${story.title}`}
                          className={`relative flex items-start gap-3 overflow-hidden rounded-xl px-3 py-2.5 transition-colors ${isActive ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'}`}
                        >
                          <span className={`text-[13px] font-black tabular-nums ${isActive ? 'text-[#FACC15]' : 'text-white/35'}`}>{pad(index + 1)}</span>
                          <span className={`min-w-0 text-[13px] font-semibold leading-snug line-clamp-2 ${isActive ? 'text-white' : 'text-white/70'}`}>{story.title}</span>
                          {/* Avance de la rotación: su animationend pasa a la siguiente */}
                          <span aria-hidden className="absolute inset-x-3 bottom-0 h-[2px] overflow-hidden rounded bg-white/10">
                            {isActive && rotating && (
                              <span
                                key={`${current.id}-${active}`}
                                className="block h-full w-full origin-left bg-[#FACC15]"
                                style={{ animation: `nx-progress ${ROTATE_MS}ms linear forwards`, animationPlayState: paused ? 'paused' : 'running' }}
                                onAnimationEnd={advance}
                              />
                            )}
                            {isActive && !rotating && <span className="block h-full w-full bg-[#FACC15]" />}
                          </span>
                        </StoryLink>
                      </li>
                    )
                  })}
                </ol>
                {rotating && (
                  <button
                    type="button"
                    onClick={() => setUserPaused((p) => !p)}
                    aria-pressed={userPaused}
                    aria-label={userPaused ? 'Reanudar rotación de portada' : 'Pausar rotación de portada'}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/60 ring-1 ring-white/15 hover:bg-white/10 hover:text-white"
                  >
                    {userPaused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
                  </button>
                )}
              </nav>
            )}
          </div>
        </div>
      </div>

      <StageMatchSpine matches={matches} className="hidden xl:flex" />
    </div>
  )
}
