---
tipo: módulo
capa: Frontend
ruta: frontend/src/components/portal
archivos: 6
lineas: 949
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Portal · Partidos

> Ventana flotante del partido (mismo patrón que noticias/tabla): abre al instante con lo que ya se sabe del marcador y completa con el detalle. Se cierra con X, Esc, el fondo o deslizando hacia abajo en el teléfono. En vivo se actualiza cada 15 s, anima el marcador y muestra "¡GOOOL!". Bajo cada gol, "datos inteligentes" del goleador a medida que llegan.

Capa: [[Frontend]] · 6 archivos · 949 líneas · 0 pruebas

Parte de: [[Portal]]

## Depende de
- [[lib · Partidos y marcadores]] · 13
- [[Tipos compartidos]] · 4
- [[Portal · base]] · 4
- [[lib · Feed del portal]] · 3
- [[Frontend · context]] · 2
- [[Studio · lab]] · 1
- [[Portal · Fans]] · 1
- [[Portal · Anuncios]] · 1
- [[Componentes · news]] · 1

## Llama a la API
- [[API · sports]] · 1

## Lo usan
- [[Portal · base]] · 7
- [[Portal · Reels y video]] · 4
- [[Portal · Fans]] · 3
- [[Componentes · news]] · 2
- [[Página · jugadores]] · 2
- [[Portal · Anuncios]] · 1
- [[Portal · Escenario]] · 1

## Archivos
- `frontend/src/components/portal/MatchModal.tsx` · 376
- `frontend/src/components/portal/MatchdayBoard.tsx` · 220
- `frontend/src/components/portal/LiveStrip.tsx` · 112
- `frontend/src/components/portal/MatchCard.tsx` · 103
- `frontend/src/components/portal/TableModal.tsx` · 75
- `frontend/src/components/portal/Crest.tsx` · 63
