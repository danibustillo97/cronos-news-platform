---
tipo: módulo
capa: Frontend
ruta: frontend/src/components/ads
archivos: 5
lineas: 306
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Componentes · ads

> Abstracción de posiciones de publicidad -- el resto del portal pide un AdSlot por POSICIÓN semántica ("dónde"), nunca un slotId/creativo directamente. Two real providers exist now, tried in order: 1. A house banner (admin-uploaded, real business/sponsor, managed at admin -> Publicidad, persisted in `ad_banners`) -- shown if one is active for this position. 2. Google AdSense (via AdSpace) -- the fallback when no house

Capa: [[Frontend]] · 5 archivos · 306 líneas · 0 pruebas

## Depende de
- [[lib · Anuncios]] · 3
- [[Studio · lab]] · 1

## Llama a la API
- [[API · ad_slots]] · 1

## Lo usan
- [[Portal · Anuncios]] · 4
- [[Layout y página raíz]] · 3
- [[Componentes · news]] · 1

## Archivos
- `frontend/src/components/ads/AdSlot.tsx` · 118
- `frontend/src/components/ads/AdSpace.tsx` · 64
- `frontend/src/components/ads/CookieConsent.tsx` · 43
- `frontend/src/components/ads/AdvertisingScripts.tsx` · 42
- `frontend/src/components/ads/ConsentProvider.tsx` · 39
