---
tipo: módulo
capa: Backend
ruta: backend/app/domain/voice
archivos: 2
lineas: 287
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# Dominio · voice

> How a Spanish sports narrator reads a text aloud. The TTS engine reads characters literally: "2026/27" becomes "dos mil veintiséis diagonal veintisiete" and "Raphinha" becomes "Rapina". This module rewrites the text the way a broadcaster would say it, token by token, so the subtitles can keep the original spelling: - numbers in sports formats: seasons (2026/27), scores (3-1), minutes (45+2'), money (€120 M), ordinals

Capa: [[Backend]] · 2 archivos · 287 líneas · 0 pruebas

Parte de: [[Reel Engine]] · [[Voz IA del narrador]]

## Lo usan
- [[API · voice]] · 1

## Archivos
- `backend/app/domain/voice/pronunciation.py` · 287
- `backend/app/domain/voice/__init__.py` · 0
