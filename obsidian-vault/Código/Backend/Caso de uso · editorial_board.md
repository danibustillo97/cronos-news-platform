---
tipo: módulo
capa: Backend
ruta: backend/app/application/use_cases
archivos: 1
lineas: 475
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Caso de uso · editorial_board

> Editorial board (Kanban) use cases -- the one screen the newsroom works in. Columns, in the order an article moves through them: incoming Entrantes new candidates from the scraper (DISCOVERED/SELECTED) writing Redactando drafts being written by a person, or by the AI (job QUEUED/RUNNING/FAILED, no article yet) review Por revisar REVIEW_REQUIRED / VALIDATED (needs a human) and APPROVED (ready to publish) scheduled Pro

Capa: [[Backend]] · 1 archivos · 475 líneas · 0 pruebas

## Depende de
- [[Dominio · discovery]] · 3
- [[Dominio · shared]] · 2
- [[Caso de uso · artifact]] · 1
- [[Caso de uso · discovery]] · 1
- [[Dominio · artifact]] · 1
- [[Dominio · category]] · 1
- [[Dominio · ports]] · 1
- [[Dominio · story]] · 1
- [[Dominio · editorial]] · 1

## Lo usan
- [[API · editorial]] · 2
- [[Backend · container]] · 1
- [[Jobs programados]] · 1

## Archivos
- `backend/app/application/use_cases/editorial_board.py` · 475
