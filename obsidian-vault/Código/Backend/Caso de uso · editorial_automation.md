---
tipo: módulo
capa: Backend
ruta: backend/app/application/use_cases
archivos: 1
lineas: 239
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Caso de uso · editorial_automation

> Editorial automation use cases: read/update the switch, and the autopilot that runs after each scraper pass (GitHub Actions). The autopilot only orchestrates existing, already-tested use cases -- DecideDiscoveryItem (SELECT -> SEND_TO_EDITORIAL), TriggerArtifact and RunArtifactJob -- so an automatic draft is exactly the same thing as one an editor asked for by hand. It publishes ONLY when "Publicación automática" is 

Capa: [[Backend]] · 1 archivos · 239 líneas · 0 pruebas

## Depende de
- [[Dominio · discovery]] · 2
- [[Caso de uso · artifact]] · 2
- [[Dominio · artifact]] · 1
- [[Dominio · automation]] · 1
- [[Dominio · ports]] · 1
- [[Caso de uso · discovery]] · 1

## Lo usan
- [[Backend · container]] · 1
- [[API · settings]] · 1

## Archivos
- `backend/app/application/use_cases/editorial_automation.py` · 239
