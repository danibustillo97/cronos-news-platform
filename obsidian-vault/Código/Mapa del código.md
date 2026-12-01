---
tipo: mapa
generado: 2026-12-01
tags:
  - código
  - mapa
aliases:
  - Grafo del código
---

# Mapa del código

Generado desde el código el 2026-12-01: **169 módulos** y **597 conexiones** (imports reales y llamadas del frontend a la API).
Regenéralo con `python obsidian-vault/_scripts/generar_grafo.py`.

## Capas
- [[Frontend]] — Next.js: portal, editorial, motor visual, motor de reels
- [[Backend]] — FastAPI en capas: dominio → casos de uso → infraestructura → API
- [[Automatización]] — scraper, jobs programados y runtime local

## Funcionalidades
- [[Motor visual NEXUS]] — Gráficos nativos, animados e interactivos dentro de las noticias (:::marcador, :::ficha, :::itinerario…), con escudos oficiales y Lectura NEXUS.
- [[Reel Engine]] — Reels verticales dibujados en canvas: guion → escenas → voz IA → mezcla → MP4, seguros para TikTok, Instagram, Facebook, Shorts y X.
- [[Voz IA del narrador]] — Narración neuronal gratuita (edge-tts) frase por frase, con pausas por puntuación, entonación por frase y diccionario de pronunciación.
- [[Fichas y duelos de jugadores]] — Póster del jugador con foto recortada (sin fondo) o foto real verificada, colores del club y cifras; duelos de dos fichas.
- [[Prompt editorial de IA]] — El brief a ChatGPT: tipo de noticia, estructura de la pieza, datos a investigar, gráficos por tipo, SEO, portada y guion del reel.
- [[Descubrimiento de noticias]] — Scraper de fuentes (GitHub Actions) y botón «Buscar» del runtime local que alimentan el radar de Editorial.
- [[Portal]] — La portada pública: escenario, feed de 24 h, partidos en vivo, reels, encuestas y anuncios.
- [[Publicación]] — Validación del artículo (bloqueos y avisos), categoría automática y publicación inmediata o programada.

## Los módulos más conectados
- [[Backend · container]] · 21 lo usan, depende de 27
- [[Dominio · ports]] · 26 lo usan, depende de 15
- [[API · aplicación]] · 19 lo usan, depende de 21
- [[Portal · base]] · 22 lo usan, depende de 17
- [[lib · Sesión, Supabase y seguridad]] · 26 lo usan, depende de 0
- [[Dominio · shared]] · 26 lo usan, depende de 0
- [[Studio · lab]] · 24 lo usan, depende de 1
- [[lib · Feed del portal]] · 19 lo usan, depende de 4
- [[Componentes · news]] · 7 lo usan, depende de 15
- [[Infra · persistence]] · 4 lo usan, depende de 18
- [[Tipos compartidos]] · 19 lo usan, depende de 0
- [[lib · Partidos y marcadores]] · 13 lo usan, depende de 4

## Contexto
- [[Home]] · [[Stack Técnico]] · [[Estructura del Proyecto]] · [[Supabase]] · [[Roadmap]]
