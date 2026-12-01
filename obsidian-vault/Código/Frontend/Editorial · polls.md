---
tipo: módulo
capa: Frontend
ruta: frontend/src/components/admin/Editorial/polls
archivos: 4
lineas: 943
pruebas: 2
generado: 2026-12-01
tags:
  - código
  - frontend
---

# Editorial · polls

> "Encuestas": polls and debates for the portal. Create, edit, open/close, feature one on the homepage, attach one to an article, and watch results. Layout: a horizontal rail of polls on top (no side list stealing width), the editor in the middle and a live portal preview beside it (below on phones), with a sticky save bar on small screens. Contract: backend/app/presentation/api/polls.py

Capa: [[Frontend]] · 4 archivos · 943 líneas · 2 pruebas

## Depende de
- [[Studio · lab]] · 2
- [[lib · Sesión, Supabase y seguridad]] · 2
- [[lib · Utilidades]] · 1

## Llama a la API
- [[API · sports]] · 1

## Lo usan
- [[Editorial · mesa]] · 1

## Archivos
- `frontend/src/components/admin/Editorial/polls/PollsStudio.tsx` · 450
- `frontend/src/components/admin/Editorial/polls/PollGenerator.tsx` · 263
- `frontend/src/components/admin/Editorial/polls/pollPrompt.ts` · 128
- `frontend/src/components/admin/Editorial/polls/pollDraft.ts` · 102
