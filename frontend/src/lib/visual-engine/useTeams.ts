'use client'

// React side of the team directory: load once (12 h browser cache), then
// dress every visual under a root with real crests and colours.

import { useEffect, useMemo, useState, type RefObject } from 'react'
import { apiUrl } from '@/studio/lab/api-client'
import { dressVisuals, loadTeams, sideTones, toneVars, type Team, type TeamDirectory } from './teams'
import { dressPlayers } from './players'

export function useTeamDirectory(): TeamDirectory | null {
  const [dir, setDir] = useState<TeamDirectory | null>(null)
  useEffect(() => {
    let alive = true
    loadTeams(apiUrl('/api/sports/teams')).then((d) => { if (alive) setDir(d) })
    return () => { alive = false }
  }, [])
  return dir
}

/** Teams of the story (headline first, then tags) and the article palette they set. */
export function useStoryTeams(dir: TeamDirectory | null, title: string, tags: string[] = []) {
  return useMemo(() => {
    if (!dir) return { teams: [] as Team[], vars: {} as Record<string, string> }
    const fromTitle = dir.find(title, 2)
    const teams = fromTitle.length >= 2 ? fromTitle : [...fromTitle, ...dir.find(tags.join(' · '), 2)].filter((t, i, all) => all.findIndex((x) => x.id === t.id) === i).slice(0, 2)
    const [a, b] = sideTones(teams[0] ?? null, teams[1] ?? null)
    return { teams, vars: toneVars('--nx-art', a, b) }
  }, [dir, title, tags])
}

/** Re-dress the visuals under `ref` whenever `version` changes (new body, edited block). */
export function useDressVisuals(ref: RefObject<HTMLElement | null>, dir: TeamDirectory | null, version: unknown) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Player photos don't need the team directory; crests do.
    const frame = requestAnimationFrame(() => { dressPlayers(el, apiUrl); if (dir) dressVisuals(el, dir) })
    return () => cancelAnimationFrame(frame)
  }, [ref, dir, version])
}
