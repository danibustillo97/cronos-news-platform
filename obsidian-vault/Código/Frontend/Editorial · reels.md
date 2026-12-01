---
tipo: módulo
capa: Frontend
ruta: frontend/src/components/admin/Editorial/reels
archivos: 9
lineas: 3320
pruebas: 1
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Editorial · reels

> Reel Engine v2 — draws one frame of a reel at time t (1080×1920 canvas). Pure function of (plan, assets, t): the player and the exporter call the same thing, so the preview IS the video. Motion language: one continuous dark stage for the whole reel; at each cut the outgoing scene lifts and fades while the new one rises in (no flashes, no wipes). Pictures sit at the top and dissolve into the stage; text keeps one size

Capa: [[Frontend]] · 9 archivos · 3.320 líneas · 1 pruebas

Parte de: [[Reel Engine]] · [[Voz IA del narrador]]

## Depende de
- [[Editorial · blocks]] · 9
- [[Editorial · capsules]] · 4
- [[Motor visual · núcleo]] · 3
- [[Motor visual · equipos y jugadores]] · 3
- [[Studio · lab]] · 2
- [[lib · Medios e imágenes]] · 1
- [[Motor visual · inteligencia editorial]] · 1

## Llama a la API
- [[API · voice]] · 2

## Lo usan
- [[Editorial · blocks]] · 1
- [[Editorial · cover]] · 1

## Archivos
- `frontend/src/components/admin/Editorial/reels/draw.ts` · 1595
- `frontend/src/components/admin/Editorial/reels/ReelStudio.tsx` · 609
- `frontend/src/components/admin/Editorial/reels/media.ts` · 279
- `frontend/src/components/admin/Editorial/reels/plan.ts` · 249
- `frontend/src/components/admin/Editorial/reels/PlatformOverlay.tsx` · 200
- `frontend/src/components/admin/Editorial/reels/ReelPlayer.tsx` · 177
- `frontend/src/components/admin/Editorial/reels/platforms.ts` · 104
- `frontend/src/components/admin/Editorial/reels/record.ts` · 79
- `frontend/src/components/admin/Editorial/reels/useMix.ts` · 28
