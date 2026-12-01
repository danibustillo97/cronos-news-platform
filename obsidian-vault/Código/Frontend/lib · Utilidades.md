---
tipo: módulo
capa: Frontend
ruta: frontend/src/lib
archivos: 3
lineas: 291
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - frontend
---

# lib · Utilidades

> Capa de modelo para la nueva composición editorial del Home -- Creador / Publicación / Cobertura. NEXUS hoy no tiene ninguna de estas entidades en el backend (no hay tabla de creadores, no hay video_url/ audio_url en `news` -- confirmado leyendo domain/ y los schemas SQL). Por eso este archivo no inventa datos: son TIPOS preparados para recibir contenido real (API/WebSocket/streaming/CMS, como pidió el brief), más AD

Capa: [[Frontend]] · 3 archivos · 291 líneas · 0 pruebas

## Depende de
- [[Tipos compartidos]] · 2
- [[lib · Feed del portal]] · 1

## Lo usan
- [[Componentes · platform]] · 3
- [[Editorial · blocks]] · 3
- [[Componentes · news]] · 1
- [[Editorial · capsules]] · 1
- [[Editorial · polls]] · 1
- [[Página · creador]] · 1

## Archivos
- `frontend/src/lib/platform.ts` · 134
- `frontend/src/lib/textUtils.ts` · 129
- `frontend/src/lib/chatgpt.ts` · 28
