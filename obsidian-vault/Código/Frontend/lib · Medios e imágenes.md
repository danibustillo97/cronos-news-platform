---
tipo: módulo
capa: Frontend
ruta: frontend/src/lib
archivos: 4
lineas: 170
pruebas: 4
generado: 2026-12-01
tags:
  - código
  - frontend
---

# lib · Medios e imágenes

> Downscales and re-encodes photos in the browser before uploading. Phone photos weigh 5-12 MB; on Vercel a function accepts at most 4.5 MB per request (artifact uploads go through the /api proxy), and smaller files also publish and load faster on the site.

Capa: [[Frontend]] · 4 archivos · 170 líneas · 4 pruebas

## Lo usan
- [[Portal · Reels y video]] · 3
- [[Portal · base]] · 3
- [[Admin · NexusStudio]] · 3
- [[Componentes · news]] · 2
- [[Portal · Escenario]] · 2
- [[Componentes · platform]] · 1
- [[Editorial · mesa]] · 1
- [[Editorial · capsules]] · 1
- [[Editorial · reels]] · 1
- [[Página · leyendas]] · 1
- [[Rutas API de Next]] · 1

## Archivos
- `frontend/src/lib/imageCompression.ts` · 55
- `frontend/src/lib/imageProxyValidation.ts` · 47
- `frontend/src/lib/compressImage.ts` · 35
- `frontend/src/lib/media.ts` · 33
