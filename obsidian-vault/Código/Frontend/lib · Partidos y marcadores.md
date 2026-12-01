---
tipo: módulo
capa: Frontend
ruta: frontend/src/lib
archivos: 13
lineas: 922
pruebas: 6
generado: 2026-12-01
tags:
  - código
  - frontend
---

# lib · Partidos y marcadores

> Centro de partido -- lógica pura. Contrato (backend): GET /api/matches/{league}/{eventId} -> MatchDetail GET /api/matches/insights/player/{athleteId} -> PlayerInsights

Capa: [[Frontend]] · 13 archivos · 922 líneas · 6 pruebas

## Depende de
- [[Tipos compartidos]] · 2
- [[Studio · lab]] · 2
- [[lib · Sesión, Supabase y seguridad]] · 1
- [[lib · Feed del portal]] · 1

## Llama a la API
- [[API · matches]] · 2
- [[API · sports]] · 2

## Lo usan
- [[Portal · Partidos]] · 13
- [[Portal · Reels y video]] · 8
- [[Página · deportes]] · 8
- [[Portal · base]] · 6
- [[Componentes · news]] · 3
- [[Portal · Anuncios]] · 3
- [[Portal · Fans]] · 2
- [[Admin · Broadcaster]] · 2
- [[lib · Feed del portal]] · 1
- [[lib · Cápsulas y reels del portal]] · 1
- [[Portal · Escenario]] · 1
- [[Página · explorar]] · 1
- [[Página · leyendas]] · 1

## Archivos
- `frontend/src/lib/matchCenter.ts` · 185
- `frontend/src/lib/streamSource.ts` · 139
- `frontend/src/lib/standings.ts` · 119
- `frontend/src/lib/footballBroadcastStorage.ts` · 75
- `frontend/src/lib/useMatchCenter.ts` · 67
- `frontend/src/lib/leagueLogos.ts` · 66
- `frontend/src/lib/useStandings.ts` · 65
- `frontend/src/lib/useScoreboard.ts` · 40
- `frontend/src/lib/hlsLoader.ts` · 39
- `frontend/src/lib/sportsLeagues.ts` · 38
- `frontend/src/lib/matchStatus.ts` · 36
- `frontend/src/lib/matchPhase.ts` · 34
- `frontend/src/lib/matchModalBus.ts` · 19
