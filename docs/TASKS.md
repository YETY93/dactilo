# Dactilo — Backlog inicial de implementación

> **Estado de cierre del MVP (F0–F2C):** implementado y verificado el 2026-12-15.  
> **Desviaciones prácticas respecto al diseño:** el layout ANSI US 96 % vive en `src/app/domain/keyboard/layout-data.ts` (datos tipados equivalentes al JSON previsto); el test cronometrado implementado es de 60 s; la importación Markdown, los layouts lógicos LatAm/ES/US-Intl, la importación de packs de sonido y la lección de numpad quedan en F3 (v1.1); la prueba manual de Alt codes en el teclado físico real del usuario queda pendiente (el fallback de numpad y la inserción directa/IME sí están cubiertos por tests).

> Nomenclatura alineada con SPEC §10.1 y ADR-001 §16.3.  
> **MVP = F0 + F1A + F1B + F2A + F2B + F2C.** Cada tarea debe enlazar a requisitos (`FR-*`, `UC-*`) y tener PR pequeño por capa.

## F0 — Fundaciones

- [x] **F0-01** Crear proyecto Angular 22 standalone + TypeScript strict + zoneless + lint/formato + Vitest (`@angular/build:unit-test`) + Playwright. Verificar Node ≥ 22.22.3 (entorno: v26.13.1).
- [x] **F0-02** Configurar reglas de límites de capa (`domain` sin `@angular/*` ni DOM; `ui` sin Dexie directo) y scripts de CI (lint, typecheck, unit, build).
- [x] **F0-03** Definir design tokens: colores de tema claro/oscuro, paletas de dedos (default + daltonismo), tipografía, espaciado, foco visible. Sin librería UI pesada.
- [x] **F0-04** Crear `src/app/domain/keyboard/data/ansi-us-96.json` completo (main, numpad, flechas, fn; geometría 96 % compacta/1800) + esquema Zod + `fingerMap` ANSI US (SPEC §6.2–6.3) + tests de geometría/mapeo. Flechas/navegación sin dedo asignado.
- [x] **F0-05** Publicar `src/app/domain/model/` con contratos congelados: `AdvancePolicy`, `Intent` (`CharIntent`, `BackspaceIntent`, `PauseIntent`, `ResumeIntent`, `AbortIntent`), `EngineEvent`, `ErrorKind`, `ProducedBy` (`layout|shift|altcode|deadkey|ime`), `SessionMetrics`, `SessionRecord` (con `status`, `tooShort`, `statsDelta`), `LayoutProfile`, `ContentText` (`segments[]` canónico), `Settings`, `UserProgress`.
- [x] **F0-06** Crear estructura de carpetas `domain/application/infrastructure/ui`, catálogos i18n `es/en` tipados y layout base de rutas (inicio, práctica, lecciones, biblioteca, progreso, ajustes; `#/dev/recorder`).
- [x] **F0-07** Configurar PWA base (`ng add @angular/pwa`), manifiesto e iconos; verificar build estático y service worker en `localhost`.

**Salida F0:** CI verde, build medido, dominio vacío pero con contratos compilando, layout ANSI US validado.

## F1A — Dominio puro (sin UI)

- [x] **F1A-01** `TextNormalizer`: NFC, base diacrítica NFD sin `\p{M}`, comparación de caja Unicode simple; tests.
- [x] **F1A-02** `ErrorClassifier`: CORRECT, PENDING_SWAP posicional (sin timer), TRANSPOSITION, DIACRITIC, CASE, SPACE, SUBSTITUTION; tests T-01..T-16, T-19 y T-20 de SPEC §8.2.
- [x] **F1A-03** `TypingEngine` (`strict`/`tolerant`/`free`): avance, Backspace (incluye cancelar PENDING sin error), repeat ignorado, pausa/fin, `dispatch` síncrono; snapshot/restore; tests T-01..T-20.
- [x] **F1A-04** `MetricsEngine`: WPM bruto/neto, CPM, precisión (transposición = 2 pulsaciones incorrectas / 1 errorEvent), consistencia por buckets de 1 s (μ=0 → null), `activeMs` con `idleThresholdMs`; agregación Welford por tecla/dedo/bigram y `statsDelta` por sesión.
- [x] **F1A-05** Clasificación de transposición a bigramas y palabras: `transpositionEvents` + `bigramErrors` para adaptativa.
- [x] **F1A-06** `LayoutProvider` / `resolveChar`: tecla física esperada para cada carácter en `en-US`; recetas de Shift cruzado; pistas de Alt codes (`altCodes.json`) y metadata de dedo.
- [x] **F1A-07** `DrillGenerator` (PRNG sembrado): selección por errorRate/transposición/dueDate; fallback a pares curados; validación de caracteres representables.
- [x] **F1A-08** Scheduler SRS simplificado (MVP): `ef`, `intervalDays`, `repetitions`, `dueDate`, lógica SPEC §5.7 y tests; paneles/analítica fina en v1.1.
- [x] **F1A-09** Property-based tests (`fast-check`): cursor ≤ longitud objetivo, conservación de contadores, restore(snapshot) idempotente, sin doble conteo.
- [x] **F1A-10** Preparar formato JSON de fixtures de eventos y guiones de grabación para `InputRouter` (se graban en F1B).

**Salida F1A:** dominio ≥ 90 % cobertura, T-01..T-20 verdes, sin una línea de UI.

## F1B — Entrada, UI de práctica y sonido (cierre de F1)

- [x] **F1B-01** `InputRouter`: `<input type="text">` real, enfocable y visualmente discreto (no `display:none`) + `keydown` + `beforeinput` + composición + deduplicación Alt code/dead key/repeat/backspace; `#/dev/recorder`.
- [x] **F1B-02** **Spike-01** en Windows real (Chrome/Edge/Firefox) con `Alt+164`, `Alt+160`, dead key US-Intl; grabar fixtures y cerrar comportamiento.
- [x] **F1B-03** `SessionStore` + `SessionRunner` (signals, rAF coalescing, pausa por foco/visibilidad, cronómetro activo, cierre `completed/timeout/aborted/abandoned` + `tooShort`).
- [x] **F1B-04** `KeyboardDiagram` SVG (ANSI US, estados, ARIA, numpad/flechas/nav).
- [x] **F1B-05** Manos integradas en el SVG del teclado (`keyboard-hands`): reposo en fila base, dedo objetivo sobre la tecla, seguimiento de pulsaciones físicas, instrucción textual + paletas daltonismo + `prefers-reduced-motion`.
- [x] **F1B-06** `TextTrack` (ventana visible, colores/iconos, chip de transposición, caret).
- [x] **F1B-07** `WebAudioSynth`: click/error/transposition/complete/streak, volumen/mute, desbloqueo en gesto, fallback silencioso.
- [x] **F1B-08** Lección guiada fila base + resultados + feedback; onboarding básico; verificación manual en 1280×720 y 1920×1080.

**Salida F1B:** demo de lección guiada con teclado/manos/sonido y fixtures de 3 navegadores; frame p95 ≤ 16.7 ms.

## F2A — Persistencia y estadísticas

- [x] **F2A-01** Dexie DB v1 (`Dactilo`) + repositorios + migraciones + `fake-indexeddb`.
- [x] **F2A-02** Cierre de sesión transaccional, `statsDelta` → agregados, retención de eventos (default 90 días / 200 sesiones), `storage.persist()` y uso estimado.
- [x] **F2A-03** Export/import `Dactilo-backup@1` con Zod/checksum; `replace` con backup automático; `merge` idempotente por `statsDelta` de sesiones nuevas; `lastExportAt` y recordatorio >30 días.
- [x] **F2A-04** Dashboard, historial, heatmap por tecla/dedo, errores por tipo, detalle de sesión.

## F2B — Contenido y práctica completa

- [x] **F2B-01** Pipeline `content/packs/core-en` + `core-es` (Markdown → JSON validado) y catálogo semilla (SPEC §12.1): ≥12 textos técnicos EN con ES, 4+ cuentos, 6+ drills.
- [x] **F2B-02** Biblioteca que fusiona built-ins (bundle JSON) + `contentTexts` (IndexedDB); detalle, traducción por párrafo, glosario, favoritos/hidden; sesiones con `contentTitle`/`contentHash`.
- [x] **F2B-03** Formulario, pegar texto e importar JSON (Markdown en F3); validación Zod, preview, duplicar/editar/eliminar.
- [x] **F2B-04** Test cronometrado (15/30/60/120 s, `free`), baseline técnico automático (FR-10 RN-10.6), onboarding completo.
- [x] **F2B-05** Práctica adaptativa + SRS simplificado + drill de transposiciones + "practicar solo lo fallado" (básico).

## F2C — PWA, accesibilidad y pulido

- [x] **F2C-01** PWA offline real (`@angular/service-worker`), actualización con aviso (`SwUpdate`), router hash y manifest/iconos.
- [x] **F2C-02** Ajustes completos, temas/paletas, fuente/tamaño, reduced motion, atajos y anuncios accesibles.
- [x] **F2C-03** Pruebas axe/Playwright/E2E, rendimiento (bundle/frame/dashboard), checklist manual de Alt codes en teclado real y validación con el usuario.

## F3 — v1.1 y F4 — v2

- [ ] **F3-01** SRS avanzado/analítica, import Markdown, packs de sonido importables, layouts lógicos LatAm/ES/US-Intl, fuente dislexia-amigable (si licencia), lección numpad, más textos/cuentos.
- [ ] **F4-01** Sincronización opcional cifrada, multiperfil, layouts físicos importables, export CSV, práctica del texto traducido, comunidad de contenido.
