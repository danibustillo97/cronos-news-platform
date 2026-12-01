---
tipo: módulo
capa: Frontend
ruta: frontend/src/app/deportes
archivos: 11
lineas: 736
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Página · deportes

> Hub de deportes real -- responde "¿qué está pasando en el deporte?" con una experiencia completa (en vivo, próximos, resultados, tablas, noticias), no una lista de artículos filtrada por categoría. Reutiliza exactamente la infraestructura ya real: useScoreboard (proxy ESPN, backend/app/presentation/api/sports.py) y StandingsTable. El toolbar de vista es deep-linkable (?view=) para que cada pestaña tenga URL propia y 

Capa: [[Frontend]] · 11 archivos · 736 líneas · 0 pruebas

## Depende de
- [[lib · Partidos y marcadores]] · 8
- [[Componentes · news]] · 7
- [[Portal · base]] · 4
- [[Componentes · layout]] · 4
- [[Frontend · context]] · 4
- [[lib · Feed del portal]] · 4
- [[Studio · lab]] · 3
- [[Tipos compartidos]] · 3
- [[Componentes · ui]] · 2
- [[lib · Sesión, Supabase y seguridad]] · 2

## Llama a la API
- [[API · sports]] · 3

## Archivos
- `frontend/src/app/deportes/DeportesClient.tsx` · 229
- `frontend/src/app/deportes/futbol/FutbolClient.tsx` · 191
- `frontend/src/app/deportes/futbol/tabla/TablaClient.tsx` · 107
- `frontend/src/app/deportes/[sport]/page.tsx` · 48
- `frontend/src/app/deportes/page.tsx` · 35
- `frontend/src/app/deportes/futbol/page.tsx` · 34
- `frontend/src/app/deportes/futbol/tabla/page.tsx` · 34
- `frontend/src/app/deportes/[sport]/layout.tsx` · 25
- `frontend/src/app/deportes/layout.tsx` · 11
- `frontend/src/app/deportes/futbol/layout.tsx` · 11
- `frontend/src/app/deportes/futbol/tabla/layout.tsx` · 11
