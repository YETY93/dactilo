# ADR-001 — Lenguaje, stack, arquitectura técnica y plan de desarrollo

> **Proyecto:** Dactilo (nombre de trabajo) — entrenador personal de mecanografía local-first.  
> **Documento:** ADR maestro + diseño técnico.  
> **Fecha:** 2026-12-15.  
> **Estado:** Aceptado para el MVP; pendiente de validación final del usuario en la revisión de arranque.  
> **Relacionado:** [`SPEC.md`](./SPEC.md) — requisitos, casos de uso, métricas y modelo de datos de producto.  
> **Entradas usadas:** borrador de producto de un subagente `architect` con DeepSeek V4.1 Flash (`mistral/deepseek-v4-1-flash-1017`); evaluación técnica de un subagente `general` con GLM-5.3 (`opencode-go/glm-5.3`); verificación con Context7 y npm el 2026-12-15; decisión final del coordinador.

---

## 0. Resumen de decisiones

| # | Decisión | Estado |
|---|---|---|
| ADR-001 | Lenguaje: **TypeScript estricto** (dominio puro portable, sin JavaScript de aplicación). | Aceptado |
| ADR-002 | UI: **Angular 22.x standalone + signals + zoneless + Angular CLI**. Se evaluaron Svelte 5, React 19, Angular 22 y vanilla TS. | Aceptado (revisable) |
| ADR-003 | Backend: **ninguno en MVP**; IndexedDB local + export/import JSON versionado. | Aceptado |
| ADR-004 | Arquitectura en capas `ui → application → domain ← infrastructure`; dominio sin DOM, sin timers, sin I/O. | Aceptado |
| ADR-005 | Captura de entrada: input real enfocable + `keydown` para identidad física/timing + `beforeinput`/`compositionend` como fuente de texto; router con deduplicación. | Aceptado |
| ADR-006 | Persistencia: **Dexie 4.x sobre IndexedDB**, esquema versionado con migraciones; JSON `Dactilo-backup@1` validado con Zod. | Aceptado |
| ADR-007 | Audio: **Web Audio API** con clicks sintetizados por defecto; packs de samples CC0/CC-BY opcionales con manifiesto y licencia. | Aceptado |
| ADR-008 | PWA: **`@angular/service-worker`** (Angular PWA), precache del shell, actualización con aviso; router hash para despliegue estático. | Aceptado |
| ADR-009 | Contenido: packs Markdown + frontmatter → JSON validado con Zod (mismo esquema en build y runtime); importación de MD/JSON del usuario. | Aceptado |
| ADR-010 | Pruebas: dominio con TDD/property-based + fixtures reales de input por navegador + TestBed/Vitest + Playwright + axe + presupuestos de rendimiento. | Aceptado |
| ADR-011 | Despliegue estático (GitHub Pages canónico; alternativas locales/estáticas), sin secretos ni infraestructura. | Aceptado |
| ADR-012 | UI: SVG para teclado/manos, Angular signals + `OnPush`, coalescing por `requestAnimationFrame`, ventana de texto, métricas a 1 Hz. | Aceptado |
| ADR-013 | Modelos/subagentes: DeepSeek para dominio/pruebas, GLM-5.3 para UI/revisión/ADR, coordinador mantiene contratos y calidad. | Aceptado |

### Versiones observadas (2026-12-15)

- Entorno local: Node `v26.13.1`, npm `11.20.0`.
- Angular CLI `22.3.1`; documentación oficial requiere Node `v22.22.3` o superior (compatible con el entorno). Angular v21+ usa zoneless por defecto; el builder de tests recomienda Vitest (`@angular/build:unit-test`).
- React `19.3.1`; Vite `8.4.4`; Dexie `4.4.7`; Zod `4.6.7`; Vitest `5.1.2`; Playwright `1.66.0`.
- Las versiones exactas se fijan en `package.json`/lockfile al crear el proyecto (F0); este ADR no congela versiones menores.

---

## 1. Contexto y fuerzas

- **Producto:** app web personal, offline-first, un usuario, con motor de tecleo de alta frecuencia (10–15 pulsaciones/s), teclado SVG con guía de dedos, biblioteca bilingüe, estadísticas locales y export/import.
- **Usuario:** desarrollador que trabaja a diario con Angular + Java (Jakarta EE) en Clarisa; teclado físico ANSI US sin Ñ; escribe español con códigos Alt; quiere inglés técnico con traducción opcional al español.
- **Equipo:** un coordinador humano/asistente y subagentes de IA que trabajan por contratos; en este entorno existe un subagente `frontend-expert` especializado en Angular y una skill `angular`.
- **Restricciones duras:** sin backend en MVP; privacidad; offline; PWA instalable; Alt codes/dead keys/IME correctos sin doble conteo; latencia de feedback P95 < 50 ms; WCAG 2.2 AA; costo de mantenimiento bajo.

---

## 2. ADR-001 — Lenguaje: TypeScript estricto

**Decisión.** TypeScript `strict`, `noUncheckedIndexedAccess`, target ES2022, ESM. Sin JavaScript de aplicación (solo scripts de build en `.mjs` si hicieran falta).

**Alternativas.** JS + JSDoc (menos fricción inicial, pero pierde exhaustividad en switches del clasificador y en migraciones); Rust/WASM (innecesario: el cuello de botella no es cómputo).

**Consecuencias.**
- Los tipos son el **contrato entre subagentes**: `Intent`, `EngineEvent`, `SessionRecord`, `LayoutProfile` se congelan en `src/app/domain/model/` y los implementadores compilan contra ellos.
- El compilador es el primer revisor; refactors asistidos por IA son más seguros.
- El dominio puro (motor, clasificador, métricas, normalización, SRS, generador de drills) representa ~40–50 % del código y es testeable en Node sin DOM.

---

## 3. ADR-002 — Framework UI: Angular 22 standalone + signals + zoneless

### 3.1 Evaluación de alternativas

El subagente GLM-5.3 construyó una matriz ponderada (puntuación 1–5) para una app local-first de un solo desarrollador. Resumen:

| Criterio | Peso | React 19 + Vite | Svelte 5 + Vite | Angular 22 | Vanilla TS |
|---|---:|---:|---:|---:|---:|
| Coste de render a alta frecuencia | 15 % | 4 | 5 | 4 | 5 |
| Peso de bundle inicial | 10 % | 3 | 5 | 2 | 5 |
| Ecosistema, ejemplos y asistencia IA | 15 % | 5 | 4 | 4 | 2 |
| Ecosistema de testing (unit + componentes) | 10 % | 5 | 4 | 5 | 3 |
| Volumen de código/boilerplate para 1 dev | 15 % | 3 | 5 | 2 | 2 |
| Familiaridad del usuario (Angular/Java diario) | 10 % | 3 | 3 | 5 | 3 |
| Tooling PWA/offline | 10 % | 5 | 5 | 4 | 2 |
| Ergonomía de UI animada (SVG manos, transiciones) | 5 % | 4 | 5 | 4 | 2 |
| Sostenibilidad y soporte a 5 años | 10 % | 5 | 4 | 5 | 3 |
| **Media ponderada (evaluación base)** | | **4.10** | **4.45** | **3.80** | **3.05** |

**Conclusión del subagente técnico:** Svelte 5 + Vite era la mejor puntuación bruta por bundle, boilerplate y rendimiento; React quedaba segunda por ecosistema; Angular penalizaba por peso/ceremonia en una herramienta personal.

### 3.2 Decisión del coordinador: Angular 22

Se elige **Angular 22.x standalone + signals + zoneless + Angular CLI**, con estas razones de contexto que la matriz base no pondera suficientemente:

1. **Mantenibilidad por el usuario:** el usuario desarrolla Angular a diario; podrá leer, extender y corregir la app sin aprender un framework nuevo. El objetivo es una herramienta personal que evolucione durante años, no solo un ejercicio de mínima bundle.
2. **Ventaja real del entorno multiagente:** el subagente `frontend-expert` y la skill `angular` disponibles están especializados en Angular (convenciones, signals, standalone, formularios). Esto reduce el riesgo de deriva y acelera la implementación coordinada frente a Svelte, donde no hay skill dedicada.
3. **Objeciones históricas a Angular ya no aplican:** Angular v21+ usa **zoneless por defecto** y el builder de tests usa **Vitest** por defecto (`@angular/build:unit-test`), con signals estables. El rendimiento para 10–15 pulsaciones/s es más que suficiente si el dominio está fuera del framework y la UI usa `OnPush` + signals + SVG (ADR-012).
4. **PWA y despliegue oficiales:** `ng add @angular/pwa` configura `@angular/service-worker`, manifiesto y `ngsw-config.json`; el build es estático y desplegable en GitHub Pages o local.
5. **Soporte y previsibilidad:** ciclo de releases y soporte a largo plazo de Angular; arquitectura fuertemente tipada que encaja con el trabajo por contratos entre subagentes.

**Salvaguardas y umbrales de revisión (cualquiera dispara reevaluar ADR-002):**
- Bundle inicial JS gzip > **350 KB** (alarma; objetivo ≤ 250 KB) tras lazy loading de rutas/contenido/packs.
- Latencia de teclado/feedback P95 > 50 ms o frame p95 > 16.7 ms a 12 cps en el harness de rendimiento.
- El usuario decide que prefiere Svelte/React para mantenerlo él mismo.
- La app crece a un producto multiusuario con necesidades de ecosistema que justifiquen React/Svelte.

**Mitigación del riesgo de framework:** el dominio (`src/app/domain/`) no importa Angular; la UI es reemplazable sin tocar motor, métricas ni persistencia. La matriz y el diseño de capas permiten migrar a Svelte/React si algún umbral se cruza.

### 3.3 Consecuencias

- ✅ Stack alineado con la experiencia del usuario y el soporte del harness (Angular skill + `frontend-expert`).
- ✅ Standalone components, signals y zoneless disponibles; sin Zone.js.
- ⚠️ Vigilar presupuesto de bundle: lazy loading de rutas, contenido y sonidos; evitar librerías UI pesadas; usar CSS/design tokens propios y SVG.
- ⚠️ El peso de Angular no debe contaminar el dominio: regla de lint para impedir imports de `@angular/*` dentro de `domain/`.

---

## 4. ADR-003 — Sin backend en MVP

**Decisión.** No hay servidor de aplicación. Persistencia local en IndexedDB; respaldo por export/import JSON; despliegue estático.

**Justificación.** Un backend añadiría autenticación, superficie de seguridad, costes y fricción offline sin requisito que lo justifique. El usuario es uno; los datos son personales y sensibles (patrones de tecleo, textos propios).

**Consecuencias.**
- ✅ Privacidad por defecto y cero llamadas de red en runtime tras la carga.
- ✅ Despliegue = archivos estáticos; sin secretos.
- ⚠️ Sin respaldo automático entre dispositivos: añadir `navigator.storage.persist()` tras la primera sesión/onboarding, mostrar uso/estimación en Ajustes y recordar exportar si `lastExportAt` > 30 días (S).
- 🔁 Si en el futuro se quiere sync multi-dispositivo, se hará sobre el contrato de export o CRDT (p. ej. Yjs/Automerge) con relay tonto, sin reescribir dominio.

---

## 5. ADR-004 — Arquitectura de capas y contratos

### 5.1 Regla de dependencias

```
ui/ (Angular)  →  application/ (casos de uso + puertos)  →  domain/ (TS puro)
                         ↑
                  infrastructure/  (implementa puertos: Dexie, InputRouter, Audio, ContentLoader, i18n, PWA)
```

- `domain/` **no** importa Angular, DOM, timers, azar no sembrado ni I/O. Recibe timestamps en cada intención; es determinista y serializable.
- `application/` orquesta casos de uso (`StartSession`, `SubmitIntent`, `FinishSession`, `GenerateDrill`, `ImportContent`, `ExportData`, `UpdateSettings`, `GetStats`) y declara puertos (`ISessionRepository`, `IStatsRepository`, `IAudioEngine`, `IContentLibrary`, `ILayoutProvider`, `IClock`).
- `infrastructure/` implementa puertos con Angular DI/Dexie/Web Audio/DOM.
- `ui/` consume casos de uso/estado; nunca toca IndexedDB ni compara eventos DOM directamente.
- Lint de límites (p. ej. `eslint-plugin-boundaries` o regla de imports) bloquea `domain → ui/infrastructure`.

### 5.2 Contratos de dominio (alto nivel, congelados hasta cambio aprobado)

```ts
// domain/model
export type AdvancePolicy = 'strict' | 'tolerant' | 'free';
export type ErrorKind = 'substitution' | 'transposition' | 'diacritic' | 'case' | 'space';
export type ProducedBy = 'layout' | 'shift' | 'altcode' | 'deadkey' | 'ime';
export type DiagnosticKind = 'char-not-produced' | 'unknown-altcode' | 'keyrepeat' | 'paste-blocked';

export interface CharIntent {
  kind: 'char';
  char: string;                 // texto ya resuelto por el InputRouter (NFC al entrar al motor)
  physicalCodes: string[];      // p. ej. ['AltLeft','Numpad1','Numpad6','Numpad4'] o ['KeyA']
  producedBy: ProducedBy;
  ts: number;                   // performance.now()/epoch ms inyectado por la capa de aplicación
}
export interface BackspaceIntent { kind: 'backspace'; ts: number }
export interface PauseIntent { kind: 'pause'; ts: number }
export interface ResumeIntent { kind: 'resume'; ts: number }
export interface AbortIntent { kind: 'abort'; ts: number }
export type Intent = CharIntent | BackspaceIntent | PauseIntent | ResumeIntent | AbortIntent;

export type EngineEvent =
  | { kind: 'advanced'; from: number; to: number; outcome: 'correct' | 'transposition' | 'diacritic' | 'case' | 'space' | 'substitution'; corrected?: boolean }
  | { kind: 'pendingSwap'; at: number; expected: string; got: string }
  | { kind: 'error'; errorKind: ErrorKind; at: number; expected: string; got: string; pair?: { expected: string; typed: string }; policyEffect: 'rejected' | 'committed' }
  | { kind: 'diagnostic'; diagnostic: DiagnosticKind; detail?: string }
  | { kind: 'finished'; metrics: SessionMetrics };

export interface TypingEngine {
  dispatch(intent: Intent): EngineEvent[]; // síncrono, O(1) amortizado
  readonly cursor: number;
  readonly policy: AdvancePolicy;
  snapshot(): EngineSnapshot;              // serializable para reanudar/depurar
}
```

> Cambiar un tipo de `domain/model` es un **cambio de contrato**: requiere actualizar este ADR + tests de compatibilidad + revisión del coordinador.

### 5.3 Estructura de carpetas propuesta

```
dactilo/
├─ public/
│  ├─ icons/                         # iconos PWA 192/512/maskable
│  └─ sounds/                        # packs opcionales (synth no necesita archivos)
├─ content/
│  ├─ packs/core-en/texts/*.md       # arquitectura EN + traducción ES
│  ├─ packs/core-es/                 # drills español, cuentos/traducciones
│  └─ schema/content.schema.ts       # Zod compartido build/runtime
├─ scripts/
│  ├─ validate-content.mjs           # Markdown+frontmatter → JSON validado
│  └─ record-input-fixtures.mjs      # apoyo para grabar eventos reales
├─ src/
│  ├─ main.ts
│  ├─ app/
│  │  ├─ app.config.ts / app.routes.ts / app.component.ts
│  │  ├─ domain/
│  │  │  ├─ model/                   # Intent, EngineEvent, SessionRecord, ContentText...
│  │  │  ├─ typing/                  # TypingEngine, SessionRunnerModel, snapshot
│  │  │  ├─ classify/                # ErrorClassifier, transpositions, diacritics
│  │  │  ├─ metrics/                 # MetricsEngine, Welford, consistency
│  │  │  ├─ keyboard/                # LayoutProfile ANSI US, FingerMap, resolveChar
│  │  │  ├─ drills/                  # DrillGenerator (PRNG sembrado)
│  │  │  └─ srs/                     # scheduler espaciado
│  │  ├─ application/
│  │  │  ├─ usecases/
│  │  │  └─ ports/
│  │  ├─ infrastructure/
│  │  │  ├─ persistence/             # Dexie DB, repositorios, migraciones, export/import
│  │  │  ├─ input/                   # InputRouter (DOM→Intent), focus manager
│  │  │  ├─ audio/                   # WebAudioSynth, SamplePackPlayer
│  │  │  ├─ content/                 # ContentLoader, validación runtime, seed
│  │  │  ├─ i18n/                    # t(), catálogos es/en tipados
│  │  │  └─ pwa/                     # SwUpdate prompt, online/offline status
│  │  └─ ui/
│  │     ├─ components/              # KeyboardDiagram + keyboard-hands, TextTrack, MetricsLive...
│  │     ├─ pages/                   # onboarding, practice, lessons, library, stats, settings
│  │     └─ stores/                  # SessionStore, SettingsStore con signals
├─ tests/
│  ├─ unit/  ├─ fixtures/input-events/{chrome,edge,firefox}/
│  ├─ components/  ├─ e2e/  └─ perf/
├─ angular.json · tsconfig.json · playwright.config.ts · eslint.config.*
└─ .github/workflows/ci.yml
```

---

## 6. ADR-005 — Captura de entrada: `keydown` + `beforeinput` + composición

Este es el punto más delicado del sistema porque los **Alt codes, dead keys e IME ocurren a nivel de SO** y los eventos sintéticos de tests no los reproducen fielmente.

### 6.1 Elemento de captura

- Un `<input type="text">` real, enfocable y accesible, **visualmente discreto** (no `display:none`, que rompe composición/IME; no debe ser el texto visible de práctica).
- Atributos: `autocomplete="off"`, `spellcheck="false"`, `autocorrect="off"`, `autocapitalize="off"`, `inputmode="text"`, `aria-label="Área de práctica de mecanografía"`.
- El texto visible de práctica es una vista renderizada (`TextTrack`) separada; el input es el sumidero de eventos.
- Se limpia `input.value = ''` después de cada `input`/commit, **excepto** durante composición activa; se limpia en `compositionend`.
- Foco: refoco automático al pulsar una tecla con la vista activa; overlay "haz clic para continuar" en `blur`; `visibilitychange` → pausa de sesión.
- `paste` se bloquea/ignora (nunca se evalúa como tecleo); `insertReplacementText`/autocorrector se rechazan.

### 6.2 Responsabilidades por evento

| Evento | Uso | Prohibido |
|---|---|---|
| `keydown` | Identidad física (`event.code`), timing, guía de dedos, sonido de click, supresión de atajos del navegador, detección de `repeat`, `altKey`+dígitos, `key === 'Dead'` | Evaluar texto |
| `beforeinput` | **Fuente única de verdad** del texto producido (`inputType`, `data`) | — |
| `input` | Respaldo/detección, limpieza del campo | Evaluar (ya evaluó `beforeinput`) |
| `compositionstart/update/end` | Confirmar dead keys/IME; no evaluar intermedios | Evaluar intermedios |
| `keyup` | Cierre de secuencia Alt code (si no llegó texto) | Evaluar texto |
| `keypress` | **Nada** (deprecado) | Todo |

### 6.3 Tabla de deduplicación (regla de oro: una intención evaluada = un evento de texto)

| Secuencia física (Windows) | Eventos DOM típicos (Chrome/Edge) | Firefox (verificar con fixtures) | Intención emitida |
|---|---|---|---|
| `a` normal | keydown(`KeyA`) → beforeinput `insertText "a"` | análogo | **1** `char('a', ['KeyA'], 'layout')` |
| `Alt+1 6 4` → `ñ` | keydown(`Numpad1..4` con `altKey`) sin texto → al soltar, `beforeinput/input "ñ"` | análogo/diferente; grabar fixture | 0 durante dígitos (suprimidos, sin error); **1** `char('ñ', ['AltLeft','Numpad1','Numpad6','Numpad4'], 'altcode')` |
| Dead key `´` + `a` (US-Intl) | keydown(`key='Dead'`) → composición → beforeinput/compositionend `"á"` | keydown(`Dead`) → keydown(`'á'`) → input | **1** `char('á', ... , 'deadkey')`; el Dead no evalúa |
| Tecla mantenida (`repeat`) | keydown ×N con `repeat=true` | igual | **1**; repetidos ignorados |
| `Backspace` | keydown + beforeinput `deleteContentBackward` si había texto | igual | **1** `backspace`, deduplicado |
| Autocorrección/replacement | — | — | Rechazada; atributos off + guard |

**Reglas del `InputRouter`:**
1. Solo `beforeinput` con `insertText`/`insertCompositionText` confirmado (o `compositionend`) produce intención `char`; los `keydown` sin texto no evalúan.
2. `keydown` con `altKey` y `code` ∈ `{Digit*, Numpad*}` → modo Alt code: suprimir evaluación/sonido de dígitos; registrar secuencia para guía visual. Al llegar texto, emitir **un** char con `producedBy='altcode'`. Si el navegador no entrega texto, un buffer interno `AltHeld{digits}` mapea al soltar `Alt` usando `altCodes.json` (§SPEC 6.4); si ambos mecanismos podrían dispararse, gana el texto real y se marca la secuencia como consumida para evitar doble emisión.
3. `keydown` con `repeat=true` → descartar.
4. `keydown` con `key === 'Dead'` → registrar tecla física para guía; no evaluar; tras `compositionend`/beforeinput llega el carácter compuesto.
5. Backspace: una intención por par keydown ∪ beforeinput-delete.
6. Código Alt desconocido o que no produce carácter → `diagnostic('unknown-altcode')` / `char-not-produced`; no error de posición.
7. El router inyecta `ts` y `physicalCodes`; el dominio no conoce el DOM.

### 6.4 Verificación multi-navegador (obligatoria antes de cerrar F2)

Los eventos sintéticos de Playwright no reproducen Alt codes/dead keys. Estrategia:
1. Ruta de desarrollo `#/dev/recorder` que registra y serializa la secuencia completa de eventos DOM (keydown/beforeinput/input/composition/keyup con todos sus campos) para guiones dados ("café", Alt+164→"ñ", dead key US-Intl, repetición, backspace, cambio de foco).
2. Grabar una vez por navegador objetivo en Windows (Chrome, Edge, Firefox) y versionar los JSON en `tests/fixtures/input-events/<browser>/*.json`.
3. Testear `InputRouter` contra esos fixtures en CI.
4. Checklist manual de QA (10 min por release) para la matriz SO × navegador × layout.
5. **Spike-01 obligatorio:** probar en el teclado ANSI US real del usuario cómo llegan `Alt+164`→`ñ`, `Alt+160`→`á`, etc. en Chrome/Edge/Firefox antes de dar por cerrada la captura.

---

## 7. ADR-006 — Motor de mecanografía, clasificador y transposiciones

### 7.1 Máquina de estados

```
[idle] → (cargar texto/config) → [ready] → (primer char: arranca cronómetro) → [running]
[running] ⇄ (blur/visibilitychange/Esc) ⇄ [paused]
[running] → texto completo | timeout(timed) | abort → [finished]
```

- El motor **no tiene reloj**: cada intención lleva `ts`; `SessionRunner` (application) materializa el tiempo activo sumando intervalos, ignorando pausas > `idleThresholdMs` (5 s).
- `dispatch()` es síncrono y O(1) amortizado; sin asignaciones grandes por pulsación.
- `snapshot()/restore()` es serializable (útil para tests y, opcionalmente, reanudar sesión).

### 7.2 Políticas y comportamiento

| Política | Error simple | Transposición confirmada | Backspace |
|---|---|---|---|
| `strict` | Se registra error y pulsación incorrecta; el carácter no se compromete; cursor no avanza hasta acertar `target[p]`. | Se registra 1 `TRANSPOSITION` y 2 pulsaciones incorrectas; **no avanza**; el usuario debe teclear ambos caracteres correctos. | Configurable (default desactivado en lecciones); si se activa, retrocede al último carácter aceptado. |
| `tolerant` | Se registra error; el carácter se compromete; avanza 1. | Se registra 1 `TRANSPOSITION`; se comprometen ambos; avanza 2. | Retrocede 1 carácter comprometido; permite reescribir; no borra errores históricos. |
| `free` | Se registra error; avanza 1. | Se registra 1 `TRANSPOSITION`; avanza 2. | Deshabilitado (test cronometrado). |

- `repeat=true` se ignora.
- Teclas modificadoras solas / dead keys / dígitos de Alt code no generan error de posición; son diagnóstico/estado.
- Política por defecto según SPEC: lecciones `strict`, textos/cuentos `tolerant`, test cronometrado `free`.

### 7.3 Clasificación de error (prioridad)

1. `CORRECT`: `input === target[p]` tras NFC.
2. `PENDING_SWAP`: `p+1 < len`, `input === target[p+1]`, `target[p+1] !== target[p]` → estado posicional pendiente, sin error aún.
3. `TRANSPOSITION`: al confirmarse `(input[p]=target[p+1] ∧ input[p+1]=target[p])` o resolver PENDING con éxito. **1 errorEvent** por par; para precisión son **2 pulsaciones de carácter incorrectas**.
4. `DIACRITIC`: mismo esqueleto NFD sin marcas `\p{M}`, distinto conjunto de marcas (`é`/`e`, `ñ`/`n`).
5. `CASE`: iguales tras plegado a minúsculas Unicode simple, distintos por caja (`A`/`a`).
6. `SPACE`: uno es espacio/tab/salto y el otro no.
7. `SUBSTITUTION`: cualquier otra diferencia.

### 7.4 Algoritmo de transposición (2 pasos, posicional)

```
onChar(c) esperando E en cursor p:
  si c === E[p] → CORRECT, avanzar 1 (si había PENDING, resolver PENDING como error retroactivo según prioridad)
  si p+1 < len && c === E[p+1] && E[p+1] !== E[p] → PENDING_SWAP(p, c)  // 0 errores aún
  si PENDING_SWAP(p, c1) && c === E[p]:
      → TRANSPOSITION confirmada del par (p, p+1)
        strict:  emitir error, NO comprometer, cursor queda en p (espera corrección)
        tolerant/free: emitir error, comprometer (c1, c), avanzar 2
  en otro caso → resolver PENDING si existía (error retroactivo del primer char) y clasificar c contra la posición que corresponda según política
```

- **PENDING es posicional, no temporal**: no hay `setTimeout` que lo resuelva; se resuelve al llegar el siguiente carácter. `Backspace` durante PENDING **cancela el pendiente sin error** (`corrections++`, cursor no cambia); una pausa explícita o inactividad lo conserva en el snapshot; al finalizar/abortar/agotar tiempo con pendiente se contabiliza como error antes de cerrar la sesión. La UI puede mostrar una ayuda tras ~1.5 s sin comprometer nada.
- Caso del usuario: objetivo `pagina`, tecleado `pagian`: p=4 esperado `n`, llega `a` = E[5] → PENDING; llega `n` = E[4] → **TRANSPOSITION** del par posiciones 4–5; 1 errorEvent. En `strict` no avanza y pide corrección; en `tolerant` avanza 2.
- Casos borde: PENDING en último carácter → clasificación directa; repetición de un carácter erróneo → resolver pendiente + clasificar el nuevo; transposición con espacio permitida; par de caracteres iguales (`aa`) nunca es transposición; Backspace durante PENDING cancela sin error.
- Test vectors obligatorios en SPEC §8.2 (T-01..T-20).

### 7.5 Normalización Unicode

- Texto de práctica y entrada se normalizan a **NFC** antes de comparar.
- Base diacrítica: `ch.normalize('NFD').replace(/\p{M}/gu, '')` (cubre `á→a`, `ñ→n`, `ü→u`).
- Sensible a mayúsculas (la caja es contenido de práctica).
- Un carácter compuesto (`á`) es un solo code point esperado/una sola intención evaluada, aunque requiera dead key + vocal o Alt code + dígitos.

---

## 8. ADR-007 — Métricas, agregación y SRS

### 8.1 Fórmulas (idénticas a SPEC §5.2)

| Métrica | Fórmula |
|---|---|
| WPM bruto | `totalCharKeystrokes / 5 / activeMinutes` |
| WPM neto | `correctCharsFinales / 5 / activeMinutes` (`correctCharsFinales`: posiciones del objetivo cuyo último carácter comprometido coincide; errores no comprometidos en `strict` no restan; incorrectos comprometidos en `tolerant`/`free` no suman; 0 si no hay correctos) |
| CPM | `correctCharsFinales / activeMinutes` |
| Precisión | `correctCharKeystrokes / (correctCharKeystrokes + wrongCharKeystrokes) * 100` |
| Consistencia | `100 * (1 - min(1, σ/μ))` de caracteres correctos por segundo en buckets de 1 s con ≥1 carácter; `null` si <2 buckets o μ = 0 |
| ErrorRate | `errorEventsAsociados / attempts * 100` |

- **Transposición:** `errorEvents +1`, pero `wrongCharKeystrokes +2` (ambas posiciones) para precisión. Los errores corregidos con Backspace cuentan; re-teclear correcto suma acierto. Las teclas físicas intermedias de Alt code no entran en precisión de caracteres; se registran en `physicalKeypresses` y `producedBy`.
- `activeMs`: suma de intervalos entre intenciones de carácter, ignorando gaps > `idleThresholdMs` (5 s); pausas de foco no suman.

### 8.2 Agregación incremental

- Estadísticos de Welford por tecla/dedo/bigrama (`n`, media, `M2`, `errN`) para plegar cada sesión en O(teclas de la sesión) sin recorrer el histórico.
- `bigramErrors`: `Map<bigrama esperado, Map<bigrama tecleado, n>>`; alimenta `GenerateDrill` de transposiciones.
- `rawLog`/`keystrokeEvents`: opcional con retención (default 90 días o 200 sesiones, configurable); el historial permanente conserva agregados y resúmenes de sesión.
- SRS: ver SPEC §5.7 (`ef`, `intervalDays`, `repetitions`, `dueDate`). En MVP se implementan la selección por `errorRate`/transposición y el scheduler SRS simplificado (actualiza intervalo/fecha tras cada repaso); en v1.1 se añaden analítica/ajustes finos y vistas de agenda.

---

## 9. ADR-008 — Persistencia con Dexie/IndexedDB

**Decisión.** Dexie 4.x sobre IndexedDB, base `Dactilo`, stores alineados con SPEC §6.7 (`sessions`, `keystrokeEvents`, `keyStats`, `bigramStats`, `wordStats`, `contentTexts`, `settings`, `progress`, `layouts`, `backups`, `meta`). Migraciones con `db.version(n).stores(...).upgrade(...)`; ids `crypto.randomUUID()` (sin autoincrement); timestamps epoch ms.

**Reglas:**
- Migraciones aditivas e inmutables una vez publicadas; backup antes de migrar; tests `fake-indexeddb` + migración v1→vN.
- `schemaVersion` en `meta`; export `Dactilo-backup@1` con checksum SHA-256; import validado con Zod; versiones futuras rechazadas; `replace` con confirmación + backup automático (máx. 3) y restauración exacta de tablas. `merge` idempotente: sesiones/contenido por `id` sin duplicar; los agregados del backup se ignoran y solo se pliegan los `statsDelta` de sesiones nuevas; ajustes locales se conservan y favoritos/hidden se unen (ver SPEC RN-09.2). `Sessions` incluye `statsDelta` compacto para permitir este fold sin logs crudos.
- `settings` fila única `profileId="local"` en MVP (preparado para multiperfil).
- `navigator.storage.persist()` se solicita tras onboarding/primera sesión; Ajustes muestra uso estimado y recordatorio de export si `lastExportAt` > 30 días. Los built-in viven en el bundle JSON validado; `contentTexts` en IndexedDB solo contiene textos de usuario (importados/pegados/duplicados) y la biblioteca fusiona ambos; `hiddenBuiltInIds` y `favorites` viven en `progress`.
- Si IndexedDB no está disponible (modo privado/bloqueado): modo efímero en memoria con banner persistente; exportación manual sigue disponible.
- Renderizado de contenido importado siempre como texto (Angular escapa por defecto; prohibido `innerHTML`/`bypassSecurityTrust*` con datos de usuario).

---

## 10. ADR-009 — Audio con Web Audio API

**Decisión.** Motor de audio singleton con **síntesis por defecto** (sin archivos ni licencias):
- Click: ráfaga de ruido corta (3–8 ms) + filtro bandpass (2–6 kHz) + envolvente exponencial; variantes `click`/`thock`/`soft` y sonidos distintos para espacio/enter; pitch ±3 % para naturalidad.
- Error: tono breve descendente (p. ej. 220→180 Hz, 60 ms); transposición: variante distinguible (o doble pulso suave).
- Completado/racha: tono corto ascendente, discreto.
- `AudioContext` singleton; `resume()`/desbloqueo en el primer gesto; buffers/parámetros preparados al arrancar. Click al `keydown` relevante (teclas de carácter, espacio, enter y **backspace**; no en dígitos de Alt code, dead keys ni repeticiones); error/transposición se añaden al evaluar. Si no hay `AudioContext`, módulo silencioso sin excepciones.
- Packs opcionales: `public/sounds/<pack>/manifest.json` + samples; manifiesto con nombre, autor, licencia (CC0/CC-BY/equivalente) y mapa evento→archivo; validación al cargar; importación de packs en v1.1; no descargar en runtime.
- Configuración: mute global, volumen 0–100, toggles por evento (`click`, `error`, `transposition`, `complete`, `streak`), selector de pack, botón de prueba; persistido en `settings`.
- Latencia objetivo: P95 < 50 ms desde pulsación hasta sonido (programar con `AudioContext.currentTime`).

---

## 11. ADR-010 — Pipeline de contenido

```
content/packs/<pack>/texts/*.md        autoría (frontmatter + párrafos + traducción ES)
        │  scripts/validate-content.mjs (build/CI) con el mismo Zod schema
        ▼
src/assets/content/generated/*.json    bundle importado por la app (lazy por pack)
        │
        ▼
IndexedDB (contentTexts) + importación runtime de MD/JSON/pegado (validación Zod)
```

- Esquema Zod: `TextItem`/`ContentText` con `license` obligatorio, `source`, `segments[]` EN/ES alineados por índice, `glossary[]`, `level`, `difficulty`, `tags`, `topic`, `estimatedMinutes`, `contentHash`.
- Autoría: párrafos cortos, tags, glosario 5–8 términos, traducción natural por segmento; catálogo semilla en SPEC §12.1.
- Validación en build y runtime: `safeParse` agrupa todos los errores; rechaza HTML/scripts, longitudes fuera de rango y licencias desconocidas. En runtime los textos del usuario viven en IndexedDB; los built-in en JSON bundleado.
- Licencias: código MIT; textos semilla originales CC-BY-4.0/CC0; cuentos originales o dominio público verificado con traducción propia; nunca copiar artículos/traducciones editoriales con copyright; Wikipedia solo en pack aislado CC-BY-SA con `NOTICE` si algún día se usa (no en semilla).
- Tipografías: self-host; si se incluye una fuente tipo lectura amigable (p. ej. OFL como Lexend) verificar licencia y atribución; para práctica, monoespaciada del sistema o JetBrains Mono OFL.

---

## 12. ADR-011 — PWA, offline, actualización y despliegue

**Decisión.** `ng add @angular/pwa` configura `@angular/service-worker`, `ngsw-config.json`, manifiesto e iconos. `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode() })`. Estrategia:
- Precache del shell (JS/CSS/HTML, iconos, fuentes self-host, contenido semilla si el tamaño es razonable; contenido/packs lazy con cache según corresponda).
- `registerType` equivalente: actualización controlada con `SwUpdate` → toast/banner "Nueva versión disponible — Recargar" sin perder sesión en curso; comprobación periódica (`SwUpdate.checkForUpdate()`).
- `navigateFallback`/router: usar **hash routing** (`useHash: true` o `withHashLocation()`) para que GitHub Pages y despliegues estáticos no tengan 404 al refrescar; documentar `baseHref` si se sirve en subruta.
- Service Worker solo en contexto seguro: `localhost` (dev/preview) o HTTPS.
- Build de producción: `ng build` → `dist/` estático. Canónico: GitHub Actions → GitHub Pages. Alternativas: Cloudflare Pages/Netlify o servidor estático local (`npx http-server dist/...` o `ng serve` para desarrollo).
- Sin CDN, fuentes externas ni peticiones de red en runtime. CSP `default-src 'self'` en la medida que el hosting lo permita.
- Manifest: nombre corto/largo, `display: standalone`, theme color, icons 192/512/maskable.

**Verificación:** offline real en `ng build` + servidor local, DevTools Application → Service Workers/Offline; Lighthouse PWA/Performance ≥ 90; flujos S1–S7 sin red.

---

## 13. ADR-012 — Render, estado y accesibilidad de la UI Angular

- **Componentes standalone** con `ChangeDetectionStrategy.OnPush`; **signals** para estado derivado (`cursor`, `nextChar`, `pendingSwap`, `liveMetrics`); **zoneless** (default Angular 21+; no añadir Zone.js).
- **Estado de sesión:** un `SessionStore` (servicio Angular) que envuelve `TypingEngine` + `SessionRunner` y expone signals finas; no Redux/NgRx en MVP. El resto de pantallas usan signals locales y servicios de aplicación.
- **Bucle de render:** `dispatch()` devuelve eventos → se encolan; un único `requestAnimationFrame` drena la cola y aplica cambios de señal/DOM coalescidos. A 12–15 cps hay 1–4 eventos/frame; blinda contra ráfagas y reflows múltiples.
- **TextTrack:** renderiza solo la ventana visible (~3 líneas, ≤ ~400 spans reciclados); actualiza clases/`aria-*` solo de índices cambiados; caret por `transform: translate`; sin `innerHTML` de contenido de usuario.
- **KeyboardDiagram + keyboard-hands:** un único SVG construido desde `LayoutProfile`; teclas, manos y leyendas comparten `viewBox`. Los dedos descansan en la fila base y `buildFingerPoses` calcula su trayectoria hasta la tecla objetivo o física pulsada. Las manos son translúcidas y las leyendas se renderizan encima. Nada de Canvas en MVP; animaciones bajo `prefers-reduced-motion`.
- **Métricas en vivo:** tick a 1 Hz (no por tecla). Audio inmediato fuera de rAF.
- **i18n:** catálogos `ui/i18n/{es,en}.json` tipados con `satisfies` para que falten claves sea error de compilación; módulo `t()` propio o `@angular/localize` si se prefiere; eje idioma UI ≠ idioma contenido.
- **Accesibilidad:** input real enfocable y accesible; instrucciones con `aria-describedby`; `aria-live="polite"` solo para hitos/cierre (nunca por tecla); estados no solo por color (subrayado/icono/patrón); foco visible; navegación completa por teclado; contraste AA; zoom 200 %; paletas de daltonismo. Auditoría axe en CI.

---

## 14. ADR-013 — Pruebas, QA y CI

| Nivel | Herramientas | Foco y umbral |
|---|---|---|
| Dominio (unit) | Vitest (builder Angular `@angular/build:unit-test`) + `fast-check` | TDD; tabla dorada SPEC §8.2 (T-01..T-20), property tests (cursor ≤ len, conservación de contadores, snapshots); cobertura dominio ≥ 90 % |
| InputRouter | Vitest + **fixtures reales grabados** por navegador | Deduplicación Alt codes/dead keys/repeat/backspace/foco; no doble conteo; matrix Windows × Chrome/Edge/Firefox |
| Componentes | Angular TestBed + Testing Library (si aporta) + `fake-indexeddb` + mock AudioContext + fake timers | KeyboardDiagram/keyboard-hands/TextTrack/SessionStore; señales, geometría de dedos y estados |
| Integración | Vitest + `fake-indexeddb` | Repositorios, transacción de cierre de sesión, export/import, migraciones, import MD/JSON |
| E2E | Playwright (Chromium/Firefox/WebKit) + axe-core | UC-01..UC-14, S1–S7, offline, export/import, teclado, a11y; 0 violaciones axe críticas/serias |
| Rendimiento | Harness de 200 intenciones en ráfaga + rAF; Lighthouse CI | `dispatch` p95 ≤ 50 µs; frame p95 ≤ 16.7 ms a 12 cps; bundle ≤ objetivo/alarma; dashboard 500 sesiones < 200 ms |
| Manual | Checklist 10 min/release | Alt codes y dead keys reales en Windows; sonido; validación en teclado ANSI US del usuario |

**Puertas CI:** lint de límites de capa + typecheck + unit + integration en cada PR; build + E2E + axe en main; cobertura global ≥ 75 %, dominio ≥ 90 %; sin `@angular/*` en `domain/`; sin `innerHTML`/`bypassSecurityTrust` con datos de usuario.

---

## 15. KPIs técnicos y presupuesto de rendimiento

| KPI | Objetivo | Medición |
|---|---|---|
| Bundle JS inicial (gzip) | ≤ 250 KB objetivo; alarma 350 KB | `ng build --stats-json` + analyzer en CI |
| FCP escritorio / TTI | < 1.5 s | Lighthouse CI |
| Frame p95 tecleando a 12 cps | ≤ 16.7 ms (60 fps) | Harness rAF |
| `dispatch` p95 dominio | ≤ 50 µs | Benchmark Node/Vitest |
| Latencia feedback visual/audio | P95 < 50 ms | Instrumentación `performance.now()` + QA |
| Cobertura dominio / global | ≥ 90 % / ≥ 75 % | Vitest coverage |
| Violaciones axe críticas/serias | 0 | E2E + axe |
| Lighthouse PWA / Performance | ≥ 90 | Lighthouse CI |
| Offline | 100 % flujos MVP | E2E offline + QA manual |

---

## 16. ADR-014 — Coordinación multiagente, modelos y validación

### 16.1 Lo ya ejecutado para este diseño

| Fase | Subagente / modelo | Entregable |
|---|---|---|
| Producto / SDD | `architect` con `mistral/deepseek-v4-1-flash-1017` (DeepSeek V4.1 Flash en Mistral) | Borrador completo de requisitos, casos de uso, métricas, modelo de datos y roadmap; revisado y corregido por el coordinador |
| Stack / arquitectura técnica | `general` con `opencode-go/glm-5.3` (GLM-5.3) | Evaluación de lenguajes, ADR técnico, captura de teclado, fixtures, pipeline de contenido, pruebas y presupuesto |
| Coordinación | Agente principal (OpenCode Go, DeepSeek V4.1 Flash) | Fusión coherente, corrección de contradicciones (transposiciones, políticas, captura), decisión final Angular y documentos finales |

### 16.2 Enrutamiento previsto para el desarrollo

| Rol | Modelo preferido | Notas |
|---|---|---|
| Coordinador / integrador | Agente principal | Mantiene SPEC/ADR y contratos; revisa y mergea; habla con el usuario |
| Dominio y pruebas (motor, clasificador, métricas, SRS) | DeepSeek V4.1 Flash/Pro | Buen razonamiento algorítmico; exigir specs cerradas y TDD |
| UI Angular, accesibilidad, biblioteca/stats | GLM-5.3 + subagente `frontend-expert` con skill `angular` | Respetar standalone/signals/zoneless y tokens de diseño |
| Contenido bilingüe / traducciones / glosario | DeepSeek o GLM con revisión humana del usuario | Licencias obligatorias; tono técnico claro; evitar copiar material con copyright |
| Revisión de PRs | Subagente `reviewer` (y especialistas `pr-*` si aplica) de familia distinta al autor | Foco en input router, migraciones, seguridad XSS, a11y, rendimiento |

**Reglas anti-deriva:**
1. Contratos primero: `domain/model` + SPEC/ADR congelados; PRs que cambien tipos pasan por coordinador.
2. CI como juez objetivo: lint de capas, typecheck, tests, cobertura, axe, presupuesto de bundle/rendimiento.
3. TDD en dominio y fixtures de input antes de confiar en la UI.
4. PRs pequeños (≤ ~400 líneas de lógica), una capa por PR, worktrees/ramas por alcance.
5. Revisión cruzada: dominio→datos, UI→a11y, a11y→todo; documentar decisiones nuevas como ADR breve.
6. Validación con el usuario al final de cada fase usando su teclado real; ajustar umbrales/UX con feedback.

### 16.3 Fases de implementación (resumen; detalle en SPEC §10)

> Nomenclatura unificada con SPEC §10.1: **MVP = F0 + F1A + F1B + F2A + F2B + F2C**.

| Fase | Contenido | Salida medible |
|---|---|---|
| **F0 — Fundaciones** | Scaffold Angular 22, TS strict, lint, Vitest, CI, layout ANSI US JSON, tokens, reglas de capa | CI verde; build medido; `domain/` sin imports de Angular |
| **F1A — Dominio puro** | `TypingEngine`, `ErrorClassifier`, `MetricsEngine`, normalización, fingerMap, `DrillGenerator`, scheduler SRS simplificado | ≥ 90 % cobertura dominio; T-01..T-20 verdes; `pagian`/`pagina` correcto |
| **F1B — Entrada + práctica viva** | `InputRouter` + recorder + fixtures; `TextTrack`; `KeyboardDiagram` con manos integradas; práctica libre/lección guiada; sonido synth; onboarding básico | Fixtures 3 navegadores; frame p95 ≤ 16.7 ms; demo de lección |
| **F2A — Persistencia e historial** | Dexie + repos + migraciones; resumen de sesión con `statsDelta`; stats/dashboard; export/import | Recarga conserva datos; roundtrip export/import; dashboard 500 sesiones < 200 ms |
| **F2B — Contenido y lecciones** | Packs EN arquitectura + ES cuentos/drills; validador; import formulario/pegado/JSON; traducción/glosario; test cronometrado; "practicar solo lo fallado"; adaptativa + SRS simplificado; baseline técnico | ≥ 12 textos + 4 cuentos + 6 drills; importación validada; compuertas de lección E2E |
| **F2C — PWA + a11y + pulido** | Service worker, offline real, accesibilidad AA, temas/paletas, onboarding completo, baseline técnico, validación usuario | Lighthouse ≥ 90; axe 0 críticos; offline 100 %; onboarding ≤ 3 min |
| **F3 — v1.1** | SRS avanzado/analítica, import Markdown, packs de sonido importables, layouts lógicos LatAm/ES/Intl, fuente dislexia-amigable (si licencia), lección numpad, más contenido | Historias v1.1 del SPEC |
| **F4 — v2** | Sincronización opcional, multiperfil, layouts físicos importables, CSV, práctica traducida, comunidad | Fuera del MVP |

---

## 17. Riesgos técnicos y mitigaciones

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| Divergencia de eventos Alt code/dead key entre navegadores | Media | Alta | Evaluar por `beforeinput`/composición; Spike-01 con teclado real; fixtures grabados por navegador; fallback de buffer; checklist manual |
| Doble conteo de intenciones | Media | Alta | Invariante "1 intención evaluada = 1 evento de texto"; tests con fixtures; `seq`/dedup; dev/recorder auditable |
| Angular pesa más de lo presupuestado | Media | Media | Lazy loading de rutas/contenido/packs; sin librerías UI pesadas; medir bundle desde F0; alarma 350 KB y revisión ADR-002 |
| IndexedDB bloqueado/cuota/corrupción | Baja/Media | Media | Modo efímero con banner; `storage.persist()`; backups; export recordatorio; manejo de errores de cuota |
| SW atascado en versión vieja | Media | Baja | `SwUpdate` prompt + comprobación periódica; banner persistente no bloqueante; documentar recarga |
| Deriva de subagentes (sobreingeniería/contratos mutados) | Media | Media | Contratos congelados, lint de capas, PRs pequeños, revisión independiente, CI como juez |
| Licencias de textos/sonidos/fuentes | Baja | Alta | `license` obligatorio en schema; contenido semilla original; packs aislados con `NOTICE`; no copiar material con copyright |
| Complejidad de transposiciones en `strict` vs `tolerant` | Media | Media | Máquina de estados explícita; vectores dorados; revisión de dominio; no usar timers |

---

## 18. Decisiones abiertas para la revisión con el usuario

1. **Nombre definitivo:** Dactilo (provisional) vs Dactilo u otro.
2. **Confirmación del stack:** Angular 22 standalone/signals/zoneless (decisión propuesta). Alternativa disponible: Svelte 5 + Vite (mejor puntuación bruta del subagente GLM). Si el usuario prefiere Svelte, el dominio se mantiene igual y solo cambia `ui/`.
3. **Layout lógico en MVP:** `en-US` + Alt codes; layouts LatAm/ES/Intl en v1.1.
4. **Alcance de contenido semilla:** cuántos textos técnicos/cuentos quiere para el primer arranque y si aporta textos propios.
5. **Licencia del código:** MIT u otra.

---

## 19. Registro de cambios

| Fecha | Versión | Cambio |
|---|---|---|
| 2026-12-15 | 1.0 | Creación del ADR maestro: evaluación de lenguajes (DeepSeek + GLM), decisión Angular 22, arquitectura de capas, captura de teclado por `beforeinput` + fixtures, motor/clasificador, métricas, Dexie, audio, PWA, pruebas, KPIs, coordinación multiagente. |
