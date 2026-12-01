---
tipo: módulo
capa: Automatización
ruta: automation/runtime/app
archivos: 8
lineas: 1058
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - automatización
---

# Runtime local · runtime

> Aplicación: orquesta una Production completa corriendo `domain.PIPELINE` en orden, contra un único item_id de LAB. No sabe de FastAPI ni de HTTP (eso es `main.py`); no sabe de subprocess de LAB (eso es `lab_adapter.py`). Etapas DETERMINISTIC: el Runtime las corre solo, vía lab_adapter.run_cli. Etapas CLAUDE (editorial intelligence, story concepts, hooks, script, narrative direction, audio direction, media planning): 

Capa: [[Automatización]] · 8 archivos · 1.058 líneas · 0 pruebas

Parte de: [[Descubrimiento de noticias]]

## Archivos
- `automation/runtime/app/orchestrator.py` · 337
- `automation/runtime/app/main.py` · 262
- `automation/runtime/app/supabase_mirror.py` · 149
- `automation/runtime/app/lab_adapter.py` · 104
- `automation/runtime/app/artifacts.py` · 70
- `automation/runtime/app/domain.py` · 70
- `automation/runtime/report_creative_done.py` · 66
- `automation/runtime/app/__init__.py` · 0
