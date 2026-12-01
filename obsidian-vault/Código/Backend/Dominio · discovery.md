---
tipo: módulo
capa: Backend
ruta: backend/app/domain/discovery
archivos: 5
lineas: 485
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · discovery

> DISCOVERY — raw editorial candidates, before any editorial decision is made about them. Deliberately separate from `story` (the promoted, selected editorial unit that Production actually works on): a DiscoveryItem can exist, be scored, be ignored or archived, without ever becoming a Story. Only `send_to_editorial()` creates that link. Not a replacement for `news` (the legacy scraper's own pipeline, which keeps writin

Capa: [[Backend]] · 5 archivos · 485 líneas · 0 pruebas

Parte de: [[Descubrimiento de noticias]]

## Depende de
- [[Dominio · shared]] · 2
- [[Dominio · category]] · 1

## Lo usan
- [[Jobs programados]] · 4
- [[Caso de uso · discovery]] · 3
- [[Caso de uso · editorial_board]] · 3
- [[Caso de uso · artifact]] · 2
- [[Caso de uso · editorial_automation]] · 2
- [[Dominio · ports]] · 1
- [[API · aplicación]] · 1
- [[API · discovery]] · 1
- [[Infra · lab]] · 1
- [[Infra · persistence]] · 1

## Archivos
- `backend/app/domain/discovery/entities.py` · 242
- `backend/app/domain/discovery/trends.py` · 151
- `backend/app/domain/discovery/classification.py` · 47
- `backend/app/domain/discovery/scoring.py` · 45
- `backend/app/domain/discovery/__init__.py` · 0
