---
tipo: módulo
capa: Frontend
ruta: frontend/src/lib
archivos: 3
lineas: 567
pruebas: 2
generado: 2026-12-01
tags:
  - código
  - frontend
---

# lib · Cápsulas y reels del portal

> Feed "Reels" del home -- lógica pura. composeReels: secuencia determinista que depende SOLO de las historias (así el HTML del servidor y el del navegador coinciden y nada se reordena cuando llegan datos). Los bloques que dependen de datos que se cargan en el navegador (tablas, partidos, encuestas, datos automáticos, publicidad) entran como "slots": si al final no hay datos, la tarjeta colapsa y no deja hueco. Reglas:

Capa: [[Frontend]] · 3 archivos · 567 líneas · 2 pruebas

## Depende de
- [[Tipos compartidos]] · 1
- [[lib · Feed del portal]] · 1
- [[lib · Partidos y marcadores]] · 1

## Llama a la API
- [[API · capsules]] · 1

## Lo usan
- [[Portal · Reels y video]] · 4
- [[Portal · base]] · 3
- [[Página · leyendas]] · 2

## Archivos
- `frontend/src/lib/reels.ts` · 404
- `frontend/src/lib/capsules.ts` · 142
- `frontend/src/lib/useCapsules.ts` · 21
