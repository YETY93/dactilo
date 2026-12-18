# Dactilo

[![Repositorio](https://img.shields.io/badge/GitHub-YETY93%2Fdactilo-181717?logo=github)](https://github.com/YETY93/dactilo)
[![Licencia](https://img.shields.io/badge/licencia-MIT-blue.svg)](./LICENSE)
[![Angular](https://img.shields.io/badge/Angular-22-dd0031?logo=angular)](https://angular.dev)
[![PWA](https://img.shields.io/badge/PWA-offline-5a0fc8)](./ngsw-config.json)

Entrenador personal de mecanografía **local-first** para teclado físico **ANSI US 96 % compacto** (sin tecla Ñ), hecho para practicar inglés con textos técnicos de arquitectura, cuentos y drills de español con códigos Alt, mientras mejoras precisión y detectas tus transposiciones (`pagian` → `pagina`).

**Repositorio:** <https://github.com/YETY93/dactilo>

> Dactilo es una herramienta de práctica. No diagnostica ni trata dislexia u otros trastornos; si tienes dudas persistentes de lectura o escritura, consulta con un profesional.

## Estado

**MVP completo (F0–F2C)** implementado y verificado:

- **Teclado visual ANSI US 96 %** (101 teclas, numpad, flechas, navegación y fila de función) con tecla siguiente, pulsada, errónea, transposición, modificadores, zonas por dedo y ayuda de códigos Alt.
- **Guía de dedos «finger-first»**: riel de dedos sobre el teclado, teclas coloreadas por dedo con marcas de fila base en `F` y `J`, y ficha de yema con estela desde la tecla base hasta la tecla objetivo que sigue la pulsación física (incluidos errores). Incluye instrucción textual, paletas seguras para daltonismo y **manos opcionales** en line-art (siempre / solo al error / ocultas por defecto, con botón para mostrarlas u ocultarlas durante la práctica).
- **Motor de mecanografía puro** (`src/app/domain/`): transposiciones adyacentes posicionales sin timers, diacríticos, mayúsculas, espacios, sustituciones, políticas `strict` / `tolerant` / `free`, pausa/reanudación, snapshot y métricas WPM/CPM/precisión/consistencia.
- **Captura de entrada** por `keydown` (identidad física) + `input`/composición: códigos Alt (texto del SO o buffer interno fallback), dead keys, IME, bloqueo de pegado, sin doble conteo.
- **Práctica**: onboarding con calibración opcional, ruta guiada en inglés, drills de español con ñ/tildes/signos y Alt codes, texto técnico bilingüe con traducción bajo demanda (`F2`, panel lateral u oculta), práctica adaptativa con SRS simplificado, “practicar solo lo fallado”, test de 60 s, texto personalizado.
- **Biblioteca**: 16 textos técnicos de arquitectura + 6 cuentos originales en inglés con traducción al español por párrafo y glosario; 14 drills (8 EN + 6 ES). Filtros, favoritos, ocultar, duplicar/editar/eliminar textos propios, importar/exportar JSON, pegar texto y formulario.
- **Sonido configurable** con Web Audio API sintetizado (`synth`): clicks, espacio/enter/backspace, error, transposición, completado y racha; volumen, mute y toggles por evento.
- **Progreso local** en IndexedDB/Dexie: historial, racha, baseline de fila base y baseline técnico automático, evolución, mapa de calor por teclado (volumen/error), errores por tipo, palabras/bigramas/teclas débiles, SRS.
- **Respaldo y recuperación**: export/import `dactilo-backup@1` con checksum SHA-256, merge idempotente basado en `statsDelta`, reemplazo con backup automático, reset con confirmación.
- **PWA offline** con `@angular/service-worker`, router hash, precache de shell y contenido, aviso de actualización; **accesibilidad**: 0 violaciones críticas/serias de axe en WCAG 2.2 AA en las pantallas principales.
- **i18n de interfaz** español/inglés, temas claro/oscuro/sistema, tamaño de fuente, fuente mono/sistema, movimiento reducido, persistencia de almacenamiento y estimación de uso.

Pendiente / fuera del MVP (v1.1/v2, documentado en `docs/`): importación Markdown, layouts lógicos LatAm/ES/US-Intl, importación de packs de sonido, lección de numpad, sincronización/multiperfil y práctica de la traducción.

## Stack

- Angular 22 standalone + signals + zoneless, TypeScript estricto, SCSS con design tokens propios.
- Dexie 4 / IndexedDB, Zod 4 para validación de contenido y backups, Web Audio API, `@angular/service-worker`.
- Vitest (unitarias de dominio con property-based testing), Playwright + axe-core (E2E y accesibilidad).
- Sin backend, sin telemetría, sin peticiones de red en runtime.

Documentación de diseño:

- [`docs/SPEC.md`](./docs/SPEC.md) — SDD de producto y sistema (requisitos, casos de uso, métricas, modelo de datos, NFR, roadmap).
- [`docs/ADR-001-STACK.md`](./docs/ADR-001-STACK.md) — ADR de stack y arquitectura técnica.
- [`docs/TASKS.md`](./docs/TASKS.md) — backlog F0–F2C completado y fases futuras.

## Requisitos

- Node.js ≥ 22.22.3 (probado con `v26.13.1`) y npm.
- Navegador basado en Chromium para los E2E (`channel: chrome`); para uso normal, Chrome/Edge/Firefox recientes.

## Uso

```bash
npm install
npm start                 # http://localhost:4200
npm run build             # producción en dist/dactilo/browser
npm run preview -- 4300   # sirve el build en http://127.0.0.1:4300 (PWA/offline)
```

En `npm run preview` (o en cualquier HTTPS/localhost con el build de producción) el service worker se registra y la app funciona sin red tras la primera carga.

### Pruebas

```bash
npm run test:ci            # 106 tests unitarios (dominio + geometría de manos + guía de dedos, Vitest)
npm run validate:content   # valida los 3 JSON semilla con Zod + reglas de autoría
npm run e2e                # 9 tests E2E Playwright (8 flujos + auditoría axe WCAG 2.2 AA)
npm run format:check       # comprobación Prettier
```

Verificado manualmente en este entorno: build de producción (transferencia inicial ~197 KB gzip), service worker activo, recarga y práctica 100 % offline, export→reset→import restore, merge doble idempotente, cambio de idioma y tema oscuro.

> **Prueba pendiente en tu equipo real:** validar con tu teclado físico ANSI US en Windows que `Alt+164` produce `ñ` en tu navegador concreto (Chrome/Edge/Firefox). Dactilo acepta el carácter que entregue el sistema o, como fallback, interpreta la secuencia de numpad; además puedes usar `insertText`/IME. Los tests E2E cubren el fallback y la inserción directa.

## Estructura

```
src/app/
├─ domain/            # TS puro sin Angular/DOM: motor, clasificador, métricas, SRS, drills, layout ANSI US
├─ application/       # servicios de aplicación: sesión, progreso, ajustes, práctica, toasts
├─ infrastructure/    # Dexie, content service/schema, InputRouter, Web Audio, i18n, utilidades
└─ ui/                # shell, componentes (teclado, manos, texto) y páginas
public/content/       # semillas: core-en.json, core-es.json, drills.json
scripts/              # validate-content.mjs, serve-dist.mjs
e2e/                  # Playwright: flujos y accesibilidad
```

## Licencia

- Código: **MIT** (ver [`LICENSE`](./LICENSE)).
- Contenido semilla: original de Dactilo bajo **CC-BY-4.0** (ver [`NOTICE.md`](./NOTICE.md)).
- Sonido `synth`: generado con Web Audio API, sin assets externos.
