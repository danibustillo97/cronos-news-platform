---
tipo: módulo
capa: Backend
ruta: backend/app/infrastructure/web
archivos: 2
lineas: 107
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Infra · web

> Web-wide search of the same story for the plagiarism check. Bing News RSS returns the outlets' real article URLs (Google News only gives encoded redirects), so we search the article title there, download each page and extract its readable text. Only public http(s) hosts are fetched (no internal addresses), with short timeouts and a size cap.

Capa: [[Backend]] · 2 archivos · 107 líneas · 0 pruebas

## Lo usan
- [[Backend · container]] · 1

## Archivos
- `backend/app/infrastructure/web/story_search.py` · 106
- `backend/app/infrastructure/web/__init__.py` · 1
