---
tipo: módulo
capa: Backend
ruta: backend/app/presentation/api
archivos: 1
lineas: 191
pruebas: 0
generado: 2026-12-01
tags:
  - código
  - backend
---

# API · voice

> AI narration for reels: neural Spanish voices (Microsoft Edge's online text-to-speech, via the `edge-tts` package — free, no API key, nothing runs locally). Returns the MP3 plus the timing of every word, so the reel shows karaoke subtitles in sync with the voice. Admin-only (registered with require_admin in main.py): it spends a third party's capacity, so the public can't call it. Results are cached in memory: re-pre

Capa: [[Backend]] · 1 archivos · 191 líneas · 0 pruebas

Parte de: [[Reel Engine]] · [[Voz IA del narrador]]

## Depende de
- [[Dominio · voice]] · 1

## Lo usan
- [[Editorial · reels]] · 2

## Archivos
- `backend/app/presentation/api/voice.py` · 191
