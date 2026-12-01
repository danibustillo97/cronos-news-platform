---
tipo: módulo
capa: Frontend
ruta: frontend/src/lib
archivos: 8
lineas: 867
pruebas: 5
generado: 2026-12-01
tags:
  - código
  - frontend
---

# lib · Fans y participación

> Encuestas y debates -- lógica pura (validación del payload, porcentajes, estado de voto local). El fetch vive en lib/usePolls.ts. Contrato (backend): GET /api/polls?placement=home -> { polls: Poll[] } GET /api/polls/{id} -> Poll POST /api/polls/{id}/vote {optionId, voterId} -> Poll | 409 {detail, poll}

Capa: [[Frontend]] · 8 archivos · 867 líneas · 5 pruebas

## Depende de
- [[lib · Jugadores]] · 2

## Llama a la API
- [[API · polls]] · 2
- [[API · picks]] · 1
- [[API · social]] · 1

## Lo usan
- [[Portal · Fans]] · 11
- [[Portal · base]] · 6
- [[Portal · Reels y video]] · 4
- [[Portal · Anuncios]] · 3
- [[Página · encuestas]] · 2

## Archivos
- `frontend/src/lib/polls.ts` · 209
- `frontend/src/lib/picks.ts` · 144
- `frontend/src/lib/social.ts` · 113
- `frontend/src/lib/useSocial.ts` · 104
- `frontend/src/lib/slip.ts` · 101
- `frontend/src/lib/fanPlay.ts` · 93
- `frontend/src/lib/usePolls.ts` · 71
- `frontend/src/lib/usePicks.ts` · 32
