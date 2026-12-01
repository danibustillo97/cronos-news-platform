---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 118
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · research

> Web research for capsules (admin): real, citable material from Spanish Wikipedia that grounds the AI / ChatGPT prompt, so efemérides and legends are built from sourced facts instead of the model's memory. POST /api/admin/research {kind, query?, day?} -> { facts: [{year, text, section, url}], sources: [{title, url, excerpt}] } kind = efemeride -> football lines from the day page (Acontecimientos, Nacimientos, Fallecim

Capa: [[Backend]] · 1 archivos · 118 líneas · 0 pruebas

## Depende de
- [[API · aplicación]] · 1

## Lo usan
- [[Editorial · capsules]] · 1

## Archivos
- `backend/app/presentation/api/research.py` · 118
