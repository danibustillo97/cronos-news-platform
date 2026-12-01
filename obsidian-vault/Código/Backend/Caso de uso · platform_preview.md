---
tipo: módulo
capa: Backend
ruta: backend/app/application/use_cases
archivos: 1
lineas: 56
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Caso de uso · platform_preview

> GetPlatformPreview (P10) -- combines the same Sequence Quick Reel/Story Reel would build (via Timeline's real builder, P7) with the same DistributionProfile Safe Area (P6) already defines, so a preview UI never maintains its own parallel model of "what this will look like" -- it reads exactly what render and export would read. Deliberately does NOT attempt to flag Safe Area violations here: that needs the on-screen r

Capa: [[Backend]] · 1 archivos · 56 líneas · 0 pruebas

## Depende de
- [[Dominio · distribution]] · 2
- [[Dominio · timeline]] · 2
- [[Dominio · shared]] · 1
- [[Dominio · ports]] · 1

## Archivos
- `backend/app/application/use_cases/platform_preview.py` · 56
