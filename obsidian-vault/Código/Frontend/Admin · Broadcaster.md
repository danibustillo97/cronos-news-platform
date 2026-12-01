---
tipo: módulo
capa: Frontend
ruta: frontend/src/components/admin/Broadcaster
archivos: 85
lineas: 18320
pruebas: 30
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Admin · Broadcaster

> THE football control room (design system: football/ui.ts + --nx-* tokens). left : PRODUCTION LIBRARY — scenes (match / debate & analysis / no camera), camera sources, virtual studios, graphic packages, backgrounds center: PROGRAM canvas (tap a graphic to hide it, quick access on its edge, fullscreen) + number bar 1-9 (each number = one match) + data tabs right : CONTEXTUAL CONTROL — graphics as ON/OFF switches with t

Capa: [[Frontend]] · 85 archivos · 18.320 líneas · 30 pruebas

## Depende de
- [[Studio · lab]] · 6
- [[lib · Sesión, Supabase y seguridad]] · 3
- [[lib · Partidos y marcadores]] · 2
- [[Tipos compartidos]] · 1

## Llama a la API
- [[API · matches]] · 16
- [[API · polls]] · 7
- [[API · radio]] · 6
- [[API · sports]] · 3
- [[API · insights]] · 2
- [[API · portal]] · 2

## Lo usan
- [[Rutas API de Next]] · 3
- [[Página · broadcast]] · 2
- [[Componentes · broadcast]] · 1
- [[Página · admin]] · 1
- [[Página · invitado]] · 1

## Archivos
- `frontend/src/components/admin/Broadcaster/BroadcasterView.tsx` · 3360
- `frontend/src/components/admin/Broadcaster/football/designs.ts` · 1273
- `frontend/src/components/admin/Broadcaster/football/FootballStage.tsx` · 820
- `frontend/src/components/admin/Broadcaster/football/useFootballMatch.ts` · 587
- `frontend/src/components/admin/Broadcaster/show/studio3d.ts` · 455
- `frontend/src/components/admin/Broadcaster/compositor.ts` · 452
- `frontend/src/components/admin/Broadcaster/football/virtualSets.ts` · 451
- `frontend/src/components/admin/Broadcaster/radio/RadioStation.tsx` · 451
- `frontend/src/components/admin/Broadcaster/show/editorial.ts` · 411
- `frontend/src/components/admin/Broadcaster/engine/ProductionRoom.tsx` · 408
- `frontend/src/components/admin/Broadcaster/engine/programOutput.ts` · 395
- `frontend/src/components/admin/Broadcaster/engine/useProduction.ts` · 390
- `frontend/src/components/admin/Broadcaster/show/controller.ts` · 329
- `frontend/src/components/admin/Broadcaster/show/ShowPanel.tsx` · 327
- `frontend/src/components/admin/Broadcaster/football/FootballConsole.tsx` · 316
- `frontend/src/components/admin/Broadcaster/show/screens.ts` · 304
- `frontend/src/components/admin/Broadcaster/engine/narration.ts` · 302
- `frontend/src/components/admin/Broadcaster/football/recap.ts` · 294
- `frontend/src/components/admin/Broadcaster/football/AutoShowPanel.tsx` · 250
- `frontend/src/components/admin/Broadcaster/football/FootballDeck.tsx` · 233
- `frontend/src/components/admin/Broadcaster/radio/engine.ts` · 227
- `frontend/src/components/admin/Broadcaster/football/DataDeck.tsx` · 211
- `frontend/src/components/admin/Broadcaster/engine/automation.ts` · 207
- `frontend/src/components/admin/Broadcaster/show/director.ts` · 207
- `frontend/src/components/admin/Broadcaster/engine/sportsEvents.ts` · 205
- … y 60 más
