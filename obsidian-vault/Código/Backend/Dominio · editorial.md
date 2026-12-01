---
tipo: módulo
capa: Backend
ruta: backend/app/domain/editorial
archivos: 2
lineas: 118
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · editorial

> ORIGINALITY -- how much of an article is copied from its sources. Deterministic, explainable plagiarism check (the standard "shingling" technique used by plagiarism detectors): both texts are normalised (lower case, no accents/punctuation) and cut into overlapping 6-word sequences. originality = 1 - |article shingles found in ANY source| / |article shingles| A sentence is reported as "copied" when at least half of it

Capa: [[Backend]] · 2 archivos · 118 líneas · 0 pruebas

## Lo usan
- [[Caso de uso · editorial_board]] · 1

## Archivos
- `backend/app/domain/editorial/originality.py` · 118
- `backend/app/domain/editorial/__init__.py` · 0
