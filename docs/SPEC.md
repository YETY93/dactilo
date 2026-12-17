# Dactilo — Especificación de Producto y Sistema (SDD)

> **Nombre de trabajo:** Dactilo (renombrable).  
> **Versión:** 1.0 — 2026-12-15.  
> **Estado:** Diseño completo; listo para revisión del usuario y arranque de implementación.  
> **Naturaleza:** Aplicación web personal, local-first, offline, sin backend en MVP.  
> **Documento relacionado:** [`ADR-001-STACK.md`](./ADR-001-STACK.md) — decisión de lenguaje, framework, persistencia y arquitectura técnica.

---

## 0. Cómo leer este documento

### 0.1 Convenciones

- **Prioridad MoSCoW:** `M` = Must (MVP), `S` = Should (v1.1), `C` = Could (v2), `W` = Won't (fuera de alcance).
- **Identificadores:** `FR-xx` requisito funcional, `UC-xx` caso de uso, `RN-xx` regla de negocio, `AC-xx` criterio de aceptación, `US-xx` historia de usuario, `NFR-xx` requisito no funcional.
- **Términos clave:**
  - **Layout físico:** geometría y posición de las teclas reales del teclado (en este proyecto: ANSI US con numpad y flechas).
  - **Layout lógico:** qué carácter produce cada tecla física según el sistema operativo (US, US International, LatAm, ES…).
  - **Dedo objetivo:** dedo que la técnica de mecanografía a ciegas asigna a una tecla física.
  - **Sesión:** ejecución continua de una práctica, desde la primera pulsación hasta completar, agotar tiempo o abandonar.
  - **Transposición adyacente:** intercambio de dos caracteres contiguos respecto del texto objetivo (`pagina` → `pagian`).
  - **Strict / tolerant / free:** políticas de avance del motor (§5.4).

### 0.2 Alcance del MVP en una frase

Un entrenador personal instalable (PWA) que muestra el teclado físico, la tecla siguiente y el dedo/mano correctos; permite practicar lecciones guiadas, textos técnicos de arquitectura en inglés con traducción opcional al español, cuentos y ejercicios de español con códigos Alt; da feedback visual y sonoro inmediato, detecta transposiciones y otros errores; y guarda todo el progreso localmente con estadísticas y export/import.

### 0.3 Decisiones ya tomadas en este documento

| Tema | Decisión |
|---|---|
| Superficie | Aplicación web local-first instalable como PWA; escritorio como superficie principal. |
| Teclado físico objetivo | ANSI US **96 % compacto (1800)** con numpad y flechas, sin tecla Ñ física (según la foto del usuario; matriz de teclas ajustable en el JSON del layout). |
| Layout lógico inicial | `en-US` (coherente con el teclado físico y con el uso actual de códigos Alt para español). |
| Contenido principal | Inglés: textos técnicos de arquitectura de software + cuentos. Traducción opcional al español por párrafo. |
| Español | Módulo específico para ñ, tildes, signos y códigos Alt; layouts lógicos LatAm/ES/Intl configurables en fases posteriores. |
| Persistencia MVP | 100 % local en IndexedDB; sin cuentas ni servidor. Respaldo por export/import JSON. |
| Sonido por defecto | Web Audio API sintetizado (sin archivos externos); packs opcionales con licencia documentada. |
| Stack | Ver `ADR-001-STACK.md` (decisión: TypeScript estricto + Angular 22 standalone/signals/zoneless + PWA + Dexie/IndexedDB + Web Audio). |

### 0.4 Aviso importante

Dactilo es una herramienta de **práctica de mecanografía**, no un instrumento de diagnóstico ni tratamiento de dislexia u otro trastorno. Si el usuario presenta dificultades persistentes de lectura, ortografía o escritura manual, se recomienda consultar a un profesional.

---

## 1. Resumen ejecutivo, visión y objetivos

### 1.1 Problema

El usuario es hispanohablante y desarrollador. Su mecanografía es irregular y comete **transposiciones de letras vecinas** (`pagian` por `pagina`). No sabe con precisión qué teclas, dedos o secuencias falla. Su teclado físico es ANSI US sin tecla Ñ; cuando escribe español recurre a `Alt+164` y otros códigos Alt, lo que resulta lento. Quiere practicar con textos en inglés —especialmente técnicos de arquitectura de software— y contar con traducción al español para comprenderlos, además de cuentos y contenido ampliable.

Las herramientas genéricas no muestran el teclado físico real, no explican qué dedo usar, no entienden los códigos Alt ni el vocabulario técnico, y no ofrecen estadísticas específicas sobre transposiciones y contenido bilingüe.

### 1.2 Solución

**Dactilo** es una página/herramienta local-first con:

1. **Teclado virtual ANSI US** sincronizado con la pulsación real: tecla siguiente, pulsada, errónea, modificadores y estado de cada dedo.
2. **Guía visual de manos y dedos** estilo TypingClub: dedo resaltado, mano activa, leyenda y texto "Escribe la tecla `f` con tu dedo índice izquierdo".
3. **Motor de mecanografía** con comparación carácter a carácter, detección diferida de transposiciones adyacentes, clasificación de errores, soporte de IME/dead keys/códigos Alt y políticas de avance.
4. **Práctica variada:** lecciones guiadas, práctica libre, texto propio, test cronometrado, práctica adaptativa de transposiciones y drills de español con Alt codes.
5. **Biblioteca bilingüe:** textos técnicos de arquitectura en inglés con traducción opcional al español, glosario y cuentos; importación de textos y edición.
6. **Feedback inmediato:** colores, iconos, chips de error, sonidos sintetizados configurables.
7. **Progreso local:** WPM, CPM, precisión, consistencia, errores por tipo, mapa de calor por tecla/dedo/bigrama, historial, racha, dominio y repetición espaciada; export/import JSON.
8. **Calidad:** accesibilidad WCAG 2.2 AA, PWA offline, privacidad por defecto, rendimiento de input de baja latencia.

### 1.3 Visión

> "Que cada sesión de práctica te devuelva, en tiempo real, exactamente **qué tecla pulsar, con qué dedo, y qué error estás cometiendo** —incluidas tus transposiciones típicas— para que la precisión se vuelva automática antes que la velocidad."

### 1.4 Objetivos medibles

| ID | Objetivo | Métrica | Meta MVP / seguimiento |
|---|---|---|---|
| OB-01 | Adherencia | Días con ≥1 sesión válida en 30 días | ≥ 20 días; racha objetivo ≥ 10 |
| OB-02 | Reducción de transposiciones | Transposiciones por 1000 pulsaciones (baseline vs semana 8) | −50 % |
| OB-03 | Precisión | Precisión media en textos reales | ≥ 97 % |
| OB-04 | Velocidad | WPM neto en texto técnico inglés | +15 WPM en 12 semanas desde el **baseline técnico** (primera sesión completada de texto técnico `topic=architecture`, `language=en`, ≥80 palabras; se registra automáticamente en `progress.baseline.technical`). El baseline de onboarding (fila base) es separado y sirve para `baseline.typing`. |
| OB-05 | Dominio de teclado | Letras y símbolos frecuentes con dominio | 100 % de letras + 8 símbolos frecuentes |
| OB-06 | Latencia de feedback | P95 tiempo pulsación→feedback visual/audio | < 50 ms |
| OB-07 | Accesibilidad | Errores críticos axe en pantallas principales | 0 |
| OB-08 | Offline | Flujos MVP operativos sin red tras primera carga | 100 % |
| OB-09 | Contenido | Textos técnicos bilingües disponibles en semilla | ≥ 12 textos + 4 cuentos + 6 drills |

### 1.5 No-objetivos (MVP)

- Diagnóstico o tratamiento clínico de dislexia, TDAH u otros trastornos.
- Backend, cuentas, sincronización multidispositivo, ranking social o telemetría remota (fase posterior, opcional).
- Práctica táctil en móvil como experiencia principal (solo consulta de progreso/ajustes responsive).
- Enseñanza de inglés o de arquitectura como curso: el objetivo es practicar mecanografía con contenido comprensible.
- Soporte de teclados físicos ISO/60 %/Ergodex en MVP (la arquitectura de layouts queda preparada; ver FR-01).
- Multijugador, monetización, gamificación social o avatarización compleja.
- Corrección ortográfica o autocompletado del texto escrito: se practica lo que se teclea.

### 1.6 Principios de diseño

1. **Local-first y privacidad por defecto:** nada sale del dispositivo; el respaldo es explícito del usuario.
2. **Precisión antes que velocidad:** nunca se premia velocidad sobre acierto; las métricas separan ambas.
3. **Feedback inmediato y multicanal:** visual + sonoro configurable; nada depende de un solo canal.
4. **Layout físico ≠ layout lógico:** dibujar y asignar dedos según la geometría física; producir caracteres según el layout lógico.
5. **Los diacríticos y códigos Alt son ciudadanos de primera clase:** no son errores raros ni casos especiales ocultos.
6. **Progresión guiada y extensible:** drills → palabras → texto real → adaptativo; contenido fácil de agregar.
7. **Accesibilidad como requisito funcional.**
8. **Compatibilidad y recuperación:** datos versionados, exportables y migrables; la app funciona offline.
9. **Simplicidad operativa:** sin infraestructura que mantener; build estático desplegable en cualquier hosting o uso local.

---

## 2. Personas y escenarios

### 2.1 Personas

| ID | Persona | Perfil | Necesidades clave | Dolor actual |
|---|---|---|---|---|
| P1 | **Desarrollador que quiere dejar de cometer typos** (usuario principal) | Hispanoablante, mecanografía irregular, teclado ANSI US sin Ñ, escribe `pagian` en vez de `pagina`, usa Alt codes para tildes | Precisión, detección de transposiciones, textos técnicos en inglés con traducción opcional, guía de dedos | No sabe qué falla; las apps genéricas no muestran su teclado real ni entienden su contexto |
| P2 | **Aprendiz de arquitectura** | Quiere aprender conceptos mientras practica | Textos técnicos en inglés con español a la mano, glosario | Leer y teclear a la vez tiene fricción |
| P3 | **Practicante relajado** | Se aburre con drills; prefiere cuentos | Cuentos, textos propios, ritmo sin presión | Contenido monótono |
| P4 | **Usuario de español con Alt codes** | Escribe español en teclado US | Drills de ñ/tildes/signos y recordatorio de códigos Alt | Alt+164 es lento y propenso a error |
| P5 | **El propio usuario como revisor** | Valida la app y su progreso | Estadísticas claras, export/import, accesibilidad | Sin visibilidad del avance |

### 2.2 Escenarios principales

- **S1 — Primera vez:** onboarding → confirmar teclado físico y layout lógico → opcional calibración de 20 s (`baseline.typing`) → activar sonido y manos → guardar. El `baseline.technical` se captura automáticamente al completar el primer texto técnico válido.
- **S2 — Sesión guiada:** lección de fila base con teclado y manos resaltados, dedo indicado y sonido.
- **S3 — Texto técnico bilingüe:** practicar un texto de arquitectura en inglés; con pausa/botón se abre la traducción del párrafo actual y el glosario.
- **S4 — Transposiciones:** la app sugiere practicar `na`/`an` o las palabras donde más se invirtieron letras.
- **S5 — Español con Alt codes:** drill de palabras con ñ/tildes; al esperar `ñ`, se muestra `Alt+164` y el diagrama de la secuencia.
- **S6 — Cuento personalizado:** importar/pegar un cuento o texto propio y practicarlo.
- **S7 — Revisión semanal:** dashboard con racha, WPM, precisión, heatmap de teclas/dedos, top errores; exportar respaldo.

---

## 3. Requisitos funcionales (FR)

### FR-01 — Visualización del teclado físico y lógico (M)

**Descripción:** renderizar un teclado virtual interactivo con la geometría del teclado del usuario (ANSI US con numpad y flechas) que muestre en tiempo real la tecla siguiente, la pulsada, las erróneas, los modificadores activos y las zonas de dedos.

**Reglas de negocio:**
- **RN-01.1 Separación física/lógica.** El componente dibuja el **layout físico** (`AnsiUsKeyboard`) y recibe del motor la tecla física esperada (`KeyboardEvent.code`, p. ej. `KeyF`, `Semicolon`, `Digit1`, `Numpad4`). El **layout lógico** (`en-US` en MVP; opcional LatAm/ES/US-Intl después) mapea tecla física + modificadores → carácter producido. Cambiar el layout lógico no mueve posiciones ni dedos; cambia leyendas/resultados esperados.
- **RN-01.2 Identidad estable por `code`.** Nunca usar `event.key` para identificar la tecla física: `key` cambia con Shift, mayúsculas, IME, dead keys y layout lógico.
- **RN-01.3 Estados visuales excluyentes por tecla:** `inactive`, `next`, `pressed-correct`, `pressed-wrong`, `pressed-transposition`, `modifier-held`, `error-flash`. Prioridad de pintado: pulsada en el frame > siguiente > inactiva.
- **RN-01.4 Duración de estados transitorios:** tecla pulsada 120 ms; error/transposición 300–400 ms; configurable con `prefers-reduced-motion`.
- **RN-01.5 Modificadores:** `Shift`, `Control`, `Alt`, `AltGr` se muestran como teclas mantenidas. Si el carácter objetivo requiere Shift, se resalta la tecla de Shift del lado opuesto al de la tecla objetivo (RN-02.6). Si requiere Alt code, se muestra la secuencia completa (`Alt` + `1` + `6` + `4`).
- **RN-01.6 Numpad, flechas y navegación:** todos se renderizan en el diagrama. El numpad es usable en lecciones de numpad y códigos Alt. Las flechas y teclas de navegación (Ins, Del, Inicio/Fin, RePág/AvPág) se muestran pero **no se usan en lecciones** ni tienen dedo asignado por defecto (zona `arrows`/`nav` sin dedo; configurable en v1.1). No forman parte de lecciones de letras salvo declaración explícita (`keyboardZones: ["main", "numpad"]`).
- **RN-01.7 Layout como dato versionado:** archivo `layouts/ansi-us-96.json` con teclas, geometría, leyendas y `fingerMap`; validado con Zod al cargar. Permite importar layouts propios en fases posteriores. Si falla la carga, usar layout embebido de fallback y registrar `CONFIG_ERROR` visible en consola/ajustes.
- **RN-01.8 No depender solo del color:** cada estado incluye patrón/forma/icono y etiqueta ARIA.
- **RN-01.9 Responsive:** el diagrama escala dentro del viewport de escritorio; en pantallas estrechas permite scroll horizontal sin romper la proporción.

**Entradas / salidas:** `layoutPhysical`, `logicalMapping`, `typingState { nextChar, nextKeyId, pressedKeyId, activeModifiers, errorKeyId, transpositionKeyIds }` → componente `KeyboardDiagram` con SVG/DOM accesible, etiquetas por tecla y `aria-live` opcional.

**Validaciones:** toda tecla usada por el contenido debe existir en el layout y tener dedo asignado (o ser `Space`/modificador). Teclas sin dedo → aviso `CONFIG_ERROR` y fallback documentado.

**Criterios de aceptación:**
- AC-01.1 Si el siguiente carácter es `f`, `KeyF` queda en estado `next` y las demás `inactive`.
- AC-01.2 Si se espera `f` y se pulsa `j`, `KeyJ` parpadea como errónea y `KeyF` permanece `next`.
- AC-01.3 Cambiar layout lógico de `en-US` a `es-LatAm` actualiza leyendas/mapeo sin mover posiciones ni cambiar dedos.
- AC-01.4 El numpad y las flechas se renderizan; pulsar `Numpad4` refleja esa tecla.
- AC-01.5 El diagrama funciona con teclado completo, numpad y flechas sin solapes ni recortes a 1280×720 y 1920×1080.
- AC-01.6 Los estados son distinguibles sin percepción de color (patrón/icono/etiqueta).

---

### FR-02 — Guía de dedos y manos (M)

**Descripción:** indicar antes de cada pulsación qué dedo usar y mostrar las manos integradas en el mismo SVG del teclado, con la mano/dedo activos sobre la tecla correspondiente y la instrucción textual. Inspirado en la imagen de referencia del usuario (teclado con manos dibujadas, tecla `f` resaltada, texto "Escribe la tecla f con tu dedo índice izquierdo").

**Reglas de negocio:**
- **RN-02.1 Mapa tecla→dedo.** Cada tecla física tiene `fingerId` y `hand`; el pulgar se asigna a `Space` (aceptado con izquierdo o derecho; el hint muestra "pulgar") y a `Alt` izq. para códigos Alt. El mapa completo ANSI US está en §6.3.
- **RN-02.2 Colores consistentes.** El color del dedo es un token de tema compartido por teclado, overlay de manos y leyenda. Paletas: `default`, `deuteranopia`, `protanopia`, `tritanopia` (seguras para daltonismo).
- **RN-02.3 Modos de visualización:** `always` (manos siempre visibles), `error` (solo se animan al error), `hidden`. Persistido en `Settings`. Default: `always` durante lecciones, `error` en textos largos.
- **RN-02.4 Instrucción textual:** "Escribe la tecla **f** con tu dedo **índice izquierdo**". Se actualiza al cambiar el carácter objetivo, no en cada frame. Anuncio `aria-live="polite"` solo si `announceFingerHints=true` (evitar spam).
- **RN-02.5 Fallback sin SVG:** si el recurso de manos no carga o el usuario elige reducir detalle, mostrar etiqueta textual + punto en la tecla.
- **RN-02.6 Shift cruzado:** para caracteres con Shift, sugerir el Shift del lado contrario a la mano de la tecla objetivo (teclas de mano izquierda → `ShiftRight`; teclas de mano derecha → `ShiftLeft`). Excepciones documentadas (p. ej. si el usuario tiene una configuración ergonómica distinta).
- **RN-02.7 Códigos Alt:** al esperar un carácter producido por Alt code, mostrar la secuencia de teclas y dedos: mantener `AltLeft` con pulgar izquierdo y teclear dígitos con la mano derecha en el numpad (o fila numérica si el SO lo permite).
- **RN-02.8 Manos sobre el teclado:** los dedos comparten el `viewBox` del teclado. En reposo se alinean con `A S D F` y `J K L ;`; el dedo objetivo se desplaza hasta el centro de la tecla siguiente (por ejemplo, meñique izquierdo sobre `KeyA`) y los pulgares se separan en los extremos de `Space`. Una pulsación física, incluso incorrecta, tiene prioridad temporal sobre la guía. El estilo usa manos con contorno gris, dedo activo azul y halo suave, teclado neutro y leyendas pintadas encima para no ocultar caracteres.

**Criterios de aceptación:**
- AC-02.1 Al esperar `f`, se resalta índice izquierdo en manos, teclado y leyenda, con el texto correcto.
- AC-02.2 Al esperar `:` (Shift+`;`), se resalta `ShiftLeft` y el dedo meñique derecho para `;`.
- AC-02.3 Un dedo sin teclas (no aplica) o tecla sin dedo produce aviso y fallback, nunca crash.
- AC-02.4 Cambiar paleta recolorea teclado, manos y leyenda de forma consistente y mantiene contraste AA.
- AC-02.5 El modo `always/error/hidden` persiste entre recargas.
- AC-02.6 Al esperar `a`, el meñique izquierdo aparece sobre `KeyA`; al pasar a `s`, el anular izquierdo se desplaza a `KeyS` y el meñique vuelve a su posición base.

---

### FR-03 — Captura de entrada y motor de mecanografía (M)

**Descripción:** núcleo determinista que convierte eventos de entrada del navegador (teclado físico, composición/IME, dead keys, códigos Alt, pegado bloqueado) en tokens de carácter y los compara con el texto objetivo, clasificando errores sin doble conteo.

**Reglas de negocio:**
- **RN-03.1 Normalización.** Texto objetivo y entrada se normalizan a **NFC**. Se preservan mayúsculas, espacios, puntuación y símbolos. No se aplican correcciones ortográficas ni de comillas.
- **RN-03.2 Eventos semánticos del adaptador de entrada.** La UI no compara `KeyboardEvent.key` directamente; el `InputRouter` (infraestructura) emite las intenciones congeladas en ADR-001 §5.2:
  - `CharIntent { kind:'char', char, physicalCodes[], producedBy: layout|shift|altcode|deadkey|ime, ts }`
  - `BackspaceIntent { kind:'backspace', ts }`, `PauseIntent`, `ResumeIntent`, `AbortIntent`
  - `RawKey { code, modifiers, repeat, ts }` (solo guía de dedos/estadísticas físicas; no llega al motor)
  - `diagnostic { kind: 'char-not-produced' | 'unknown-altcode' | 'keyrepeat' | 'paste-blocked', detail? }` (solo diagnóstico)
- **RN-03.3 Captura.** Se usa un `<input type="text">` real, enfocable y accesible, visualmente discreto (no `display:none`, que rompe composición/IME), con foco persistente y limpieza tras cada commit; escucha `beforeinput`/`input`, `keydown`/`keyup` y `compositionstart/update/end`. `keydown` aporta `event.code` y modificadores para la guía visual; `beforeinput`/`input`/composición aportan el texto real. El pegado (`paste`) se bloquea o se trata como importación, nunca como tecleo (ver ADR-001 §6).
- **RN-03.4 Repetición de tecla.** `event.repeat === true` se ignora para métricas y avance (se registra como diagnóstico `keyrepeat`).
- **RN-03.5 Teclas modificadoras solas** (`Shift`, `Control`, `Alt`, `Meta`, `CapsLock`, `Tab` de navegación) actualizan estado de modificadores; no generan error de precisión ni evento de carácter.
- **RN-03.6 Dead keys e IME.** Mientras haya composición activa (`isComposing` o `compositionstart` sin `compositionend`), no se evalúa. Al `compositionend` se evalúa la cadena resultante como carácter(es) comprometidos. Los caracteres de composición no cuentan como error.
- **RN-03.7 Códigos Alt (Windows).** El adaptador reconoce `Alt` mantenido + dígitos de numpad (y fila numérica si el SO lo produce) y:
  - Si el navegador/OS entrega el carácter compuesto vía `beforeinput`/`input` (p. ej. `ñ`), se consume como `CharIntent` con `producedBy: altcode` y se ignoran los dígitos como intentos de error.
  - Si el navegador no entrega el carácter, el adaptador implementa un buffer propio `AltHeld { digits }` y, al soltar `Alt`, mapea el código a carácter (`164 → ñ`, `160 → á`, etc., ver §6.4). Debe evitar doble emisión si ambos mecanismos disparan (gana el texto real y se marca la secuencia como consumida).
  - Si el código Alt no está mapeado o no produce carácter, emitir `diagnostic('unknown-altcode' | 'char-not-produced')` con aviso visual, sin contar error de posición.
  - Un **spike técnico obligatorio** (Spike-01) validará el comportamiento real en Chrome/Edge/Firefox de Windows antes de cerrar la implementación de este punto (ver ADR-001 §6.4).
- **RN-03.8 Clasificación de error.** Al recibir un carácter en la posición `p` (0-based) del objetivo `T`:
  1. `input === T[p]` → `CORRECT`.
  2. Si `p+1 < T.length`, `input === T[p+1]` y `T[p+1] !== T[p]` → entrar en estado `PENDING_SWAP` (no emitir aún error, no avanzar). Es un estado **posicional, no temporal**: se resuelve con el siguiente carácter comprometido, con `Backspace`, con pausa/fin de sesión o al finalizar el texto; nunca por un temporizador de pared.
     - Si el siguiente carácter comprometido `c2 === T[p]`: emitir **un** evento `TRANSPOSITION` para el par `(p, p+1)` y aplicar la política (§5.4).
     - Si `c2 !== T[p]`: resolver el primer carácter como error según prioridad 3–7; luego procesar `c2` normalmente contra la posición que corresponda según la política. No existe resolución por temporizador.
     - Si se pulsa `Backspace` mientras hay `PENDING_SWAP`: cancelar el pendiente **sin generar error** (`corrections++`, cursor permanece en `p`). Una pausa explícita o inactividad conserva el pendiente; al finalizar/abortar/agotar tiempo con pendiente, se contabiliza como error antes de cerrar la sesión.
  3. Diferencia solo por diacríticos (misma forma NFD sin marcas combinantes, distinto conjunto de marcas) → `DIACRITIC`. Ej.: `é` vs `e`, `ñ` vs `n`.
  4. Diferencia solo por mayúscula/minúscula (mismo carácter plegado a minúsculas Unicode, distinto case) → `CASE`. Ej.: `A` vs `a`.
  5. Uno es espacio/tab/salto y el otro no lo es → `SPACE`.
  6. Cualquier otra diferencia → `SUBSTITUTION`.
  7. Teclas que no producen carácter → no son errores de posición; diagnóstico `char-not-produced`.
- **RN-03.9 Transposición = un evento, dos posiciones erróneas.** Un par transpuesto genera un único `TRANSPOSITION` en `errorEvents`, pero para **precisión** ambas pulsaciones de carácter cuentan como incorrectas (ver §5.2).
- **RN-03.10 Dos caracteres iguales adyacentes** (`ll`, `aa`): un intercambio no es observable; no se clasifica como transposición.
- **RN-03.11 Backspace.** Reglas por política en §5.4. Un Backspace incrementa `corrections`, no borra errores históricos y no genera error. Si hay `PENDING_SWAP`, cancela el carácter pendiente sin error. En `free` está deshabilitado.
- **RN-03.12 Fin de sesión.** La sesión termina al completar el objetivo, al vencer el tiempo (test), al pulsar "Finalizar", o al superar `idleCloseMs` (5 min) de inactividad. Cambio de pestaña/ventana (`visibilitychange`/`blur`) pausa automáticamente y no cuenta tiempo activo.
- **RN-03.13 Sin doble conteo.** Cada evento de carácter tiene un `id` y `seq` y se deduplica por `(sessionId, seq)`; la composición/Alt code produce exactamente un `CharIntent`.
- **RN-03.14 Objetivo vacío o inválido:** no se inicia sesión; mostrar error de contenido.

**Políticas de avance (resumen; detalle en §5.4):**

| Política | Uso típico | Error simple | Transposición | Backspace |
|---|---|---|---|---|
| `strict` | Lecciones y drills | Marca error, no avanza; espera el carácter correcto | Marca `TRANSPOSITION`, no avanza; pide corregir ambos | Retrocede al último carácter aceptado (opcional/configurable) |
| `tolerant` | Textos técnicos, cuentos, práctica libre | Marca error y avanza | Marca `TRANSPOSITION` y avanza 2 posiciones | Borra último carácter comprometido y retrocede |
| `free` | Test cronometrado | Marca error y avanza | Marca `TRANSPOSITION` y avanza 2 | Deshabilitado |

**Criterios de aceptación:**
- AC-03.1 Objetivo `pagina`, entrada `pagian`: se detecta `na`→`an` en posiciones 4–5 (0-based) como **un** `TRANSPOSITION`; en `strict` no avanza y pide corregir; en `tolerant` avanza dos posiciones.
- AC-03.2 Objetivo `the`, entrada `teh`: `TRANSPOSITION` en posiciones 1–2.
- AC-03.3 Objetivo `código`, entrada `codigo`: `DIACRITIC` en la `ó`; el resto correcto.
- AC-03.4 Objetivo `A`, entrada `a`: `CASE`.
- AC-03.5 Objetivo `ñ`, entrada `Alt+164`: `CORRECT` con `producedBy=altcode`; las teclas `Alt`, `1`, `6`, `4` no cuentan como errores.
- AC-03.6 Objetivo `ñ`, entrada `n`: `DIACRITIC`.
- AC-03.7 Mantener pulsada una tecla (`repeat=true`) no genera más de un evento.
- AC-03.8 Composición IME/dead key que resuelve `é` se evalúa una sola vez al `compositionend`.
- AC-03.9 En `tolerant`, objetivo `casa`, secuencia `c a x Backspace s a` registra 1 error de sustitución, 1 corrección, 4/5 aciertos de carácter (80 % precisión) y el texto final es correcto.
- AC-03.10 Pegar texto no modifica el progreso ni el texto objetivo.

**Estados del motor:** `IDLE → READY → WAITING_INPUT → (PENDING_SWAP) → CLASSIFY → COMMIT/RESET → NEXT → COMPLETED | PAUSED | ABORTED`.

---

### FR-04 — Modos de práctica y currículo (M; los ítems marcados S pasan a v1.1)

**Descripción:** distintas formas de practicar reutilizando el mismo motor y layout.

| ID | Modo | Descripción y reglas | Prio |
|---|---|---|---|
| FR-04.1 | **Lecciones guiadas** | Currículo incremental: fila base (`ASDF JKL;` y `F`/`J`), fila superior, fila inferior, números, símbolos, combinaciones/bigramas, palabras frecuentes en inglés, texto corto. Cada lección declara `allowedKeys`, `minAccuracy` (default 95 %), `targetTexts` y desbloquea la siguiente al cumplir. | M |
| FR-04.2 | **Práctica libre** | Elegir texto/drill sin desbloqueo ni progresión. | M |
| FR-04.3 | **Texto técnico/lectura** | Practicar un `ContentText` con política `tolerant`; traducción opcional y glosario. | M |
| FR-04.4 | **Texto personalizado** | Pegar/importar texto y practicarlo; puede guardarse en biblioteca. | M |
| FR-04.5 | **Drills de español** | ñ, tildes, signos `¿¡`, diéresis, parejas ortográficas y códigos Alt. | M |
| FR-04.6 | **Test cronometrado** | 15/30/60/120 s; política `free`; sin backspace; resultados al finalizar (WPM bruto/neto, precisión, consistencia, errores por tipo, top fallos). | M |
| FR-04.7 | **Práctica adaptativa** | Genera drills con bigramas/palabras/teclas de mayor tasa de error y fecha de repaso vencida. En MVP se implementa selección por errorRate/transposición y **SRS simplificado** (`ef`, `intervalDays`, `repetitions`, `dueDate`, §5.7); analítica/ajustes finos de SRS en v1.1. | M |
| FR-04.8 | **Drill de transposiciones** | Ejercicios con pares invertidos detectados por el usuario (`na`/`an`, `or`/`ro`, `he`/`eh`…) y palabras que los contienen. | M |
| FR-04.9 | **Lección de numpad** | Números y operadores con mano derecha; opcional. | S |
| FR-04.10 | **Repetir errores** | Al finalizar una sesión, botón "Practicar solo lo fallado" que genera un drill con las palabras/bigramas con error de la sesión (básico en MVP). | M |

**Reglas transversales:**
- Toda práctica crea una `Session` con `kind` (`lesson | free | content | drill | test | custom | adaptive`).
- Las lecciones usan `strict`; textos/cuentos `tolerant`; test `free`; práctica libre configurable (`strict`/`tolerant`).
- Una práctica adaptativa nunca debe contener caracteres fuera del layout lógico activo (salvo drills de Alt codes que lo declaren).
- No se puede iniciar una sesión con objetivo vacío; textos muy cortos (<10 caracteres) se permiten solo en drills.

**Criterios de aceptación:**
- AC-04.1 Completar una lección con precisión ≥ `minAccuracy` desbloquea la siguiente y persiste.
- AC-04.2 Un test de 15 s termina exactamente al vencer el tiempo y guarda resultados parciales.
- AC-04.3 La práctica adaptativa incluye al menos 80 % de ítems con errorRate > 0 cuando hay suficientes datos.
- AC-04.4 "Practicar solo lo fallado" genera un drill con las palabras falladas de la última sesión.

---

### FR-05 — Biblioteca de contenidos bilingües (M)

**Descripción:** catálogo local de textos técnicos de arquitectura en inglés, cuentos, textos en español y drills, con metadatos, traducción opcional al español, glosario, filtros y gestión.

**Metadatos de `ContentText`:**
`id`, `slug`, `title`, `language` (`en|es`), `level` (`beginner|intermediate|advanced`), `difficulty` (1–5), `tags[]`, `topic` (`architecture|story|general|drill|vocabulary`), `wordCount`, `charCount`, `estimatedMinutes`, `source { name, url?, license, author? }`, `contentHash` (SHA-256 de la concatenación canónica de `segments[].en` normalizada NFC y unida con `\n\n`), `glossary[]`, `segments[]` (`{ index, en, es? }`, párrafos alineados con la traducción), `createdAt`, `updatedAt`, `builtIn` (bool).

> **Representación canónica:** `segments[]` es la única fuente de verdad del cuerpo; no se almacena un campo `body` separado. `wordCount`/`charCount` se derivan al guardar. La traducción ES vive en `segments[].es` alineada por `index`.

**Reglas de negocio:**
- **RN-05.1 Traducción por párrafo.** Cada texto tiene `segments: [{ index, en, es? }]` como representación canónica (sin `body` duplicado). La traducción del párrafo actual puede mostrarse sin spoiler del resto.
- **RN-05.2 Política de traducción (`translationPolicy`):** `pause` (default: oculta al escribir; se abre al pausar o pulsar botón/`F2`), `side` (panel lateral siempre visible en escritorio), `hidden` (solo en detalle previo). La traducción nunca se interpone como texto objetivo salvo que el usuario elija practicar la versión española.
- **RN-05.3 Glosario.** Cada texto técnico incluye `glossary: [{ term, translation, definition? }]`; visible en pausa/detalle. Los términos del glosario pueden resaltarse en la traducción.
- **RN-05.4 Filtros y orden:** idioma, tema, nivel, dificultad, etiquetas, favoritos, duración estimada; búsqueda por título/texto. Orden default: recomendados → recientes → duración.
- **RN-05.5 Contenido semilla (built-in):** ≥ 12 textos técnicos en inglés con traducción ES, ≥ 4 cuentos en inglés con traducción ES, ≥ 6 drills de español y drills de vocabulario técnico. Catálogo semilla en §12.1. Los built-in **viven en el bundle JSON validado** (no en IndexedDB); son de solo lectura, pero se pueden "duplicar y editar" (la copia se guarda en IndexedDB como texto de usuario) y ocultar de la lista (IDs en `progress.hiddenBuiltInIds`; no se borran del bundle). La biblioteca fusiona built-ins + textos de usuario (store `contentTexts`).
- **RN-05.6 Fuentes y licencias:** cada texto declara `license` y `source`. Contenido semilla: autoría propia/original del proyecto con licencia CC-BY-4.0 o CC0; textos de dominio público solo si la traducción/edición también lo es; nunca copiar artículos o libros con copyright. Las atribuciones se muestran en el detalle y se conservan al exportar.
- **RN-05.7 Textos importados:** idioma detectado heurísticamente (stopwords) pero editable; `contentHash` recalculado; si falta licencia se marca `user-provided` y se avisa que no se redistribuya.
- **RN-05.8 Referencia histórica estable:** las sesiones guardan `contentId` + `contentHash`; borrar un texto no borra sesiones ni estadísticas; el detalle histórico muestra el título y hash.
- **RN-05.9 Almacenamiento y longitud:** los built-in se cargan del bundle JSON validado; los textos importados, pegados o duplicados se guardan en `contentTexts` (IndexedDB). Cuerpo máximo recomendado 100 000 caracteres; MVP limita a 20 000 por sesión (dividir en párrafos/sesiones si es mayor). Textos vacíos inválidos. Las sesiones guardan `contentId`, `contentHash` y `contentTitle` para que el historial no dependa de que el texto siga existiendo.
- **RN-05.10 Práctica por párrafos:** textos largos muestran progreso por párrafo y permiten practicar un párrafo, un rango o el texto completo; el objetivo de tipeo es el segmento elegido.
- **RN-05.11 Traducción no es objetivo de tipeo por defecto:** en modo bilingüe se teclea el inglés; opcionalmente (v1.1) se puede practicar el español si existe traducción.

**Criterios de aceptación:**
- AC-05.1 Importar el JSON de ejemplo (§6.5) crea un texto bilingüe visible en biblioteca y filtrable por `architecture`.
- AC-05.2 En política `pause`, la traducción no está visible al teclear; al pausar/abrir panel se muestra la del párrafo actual y el glosario.
- AC-05.3 Borrar/hide un texto no rompe sesiones históricas.
- AC-05.4 Un texto con caracteres fuera del layout lógico activo muestra advertencia antes de practicar y ofrece practicar las partes representables o cambiar de layout/IME.
- AC-05.5 Todos los textos semilla muestran fuente/licencia y tienen traducción ES completa.

---

### FR-06 — Añadir, importar y gestionar textos (M; Markdown avanzado S en v1.1)

**Descripción:** permitir que el usuario agregue textos propios (cuentos, artículos, documentación) para practicar y ampliar la biblioteca con el tiempo.

**Reglas de negocio:**
- **RN-06.1 Entradas de creación:**
  1. **Formulario:** título, idioma, nivel, tema, etiquetas, licencia/fuente, cuerpo, traducción opcional por párrafo, glosario opcional.
  2. **Pegar texto plano:** crea un texto `language=auto` en un clic; metadatos por defecto editables después.
  3. **Importar JSON** con esquema `ContentTextBundle@1` (varios textos).
  4. **Importar Markdown** sencillo (`# Título`, párrafos, y bloques opcionales `> es: ...` por párrafo o bloque `## es`) — disponible en v1.1 (S); en MVP están Formulario, Pegar texto e Importar JSON.
- **RN-06.2 Validación:** esquema Zod, tamaño máximo, texto no vacío, UTF-8, sin HTML/scripts ejecutables; sanitización al renderizar (texto escapado, nunca `innerHTML` de entrada del usuario).
- **RN-06.3 Preview obligatorio** antes de guardar importaciones con múltiples textos o traducciones; errores indican campo y causa.
- **RN-06.4 Edición/duplicado:** los textos importados son editables; los built-in se duplican para editar. Editar un texto recalcula `contentHash` y crea nueva versión lógica; no altera sesiones pasadas.
- **RN-06.5 Borrado:** los textos importados pueden ocultarse/borrarse con confirmación; built-in solo ocultar.
- **RN-06.6 Practicar ahora:** tras guardar, ofrecer botón para iniciar sesión con el texto.

**Criterios de aceptación:**
- AC-06.1 Importar Markdown con tres párrafos y bloque `> es:` crea un texto con 3 segmentos y traducción alineada.
- AC-06.2 JSON inválido muestra error claro y no guarda nada.
- AC-06.3 Pegar texto crea un texto visible en biblioteca y se puede practicar inmediatamente.
- AC-06.4 Editar/borrar no afecta estadísticas históricas.

---

### FR-07 — Retroalimentación visual y sonora en tiempo real (M)

**Descripción:** feedback inmediato por carácter y por sesión, visual y opcionalmente sonoro, sin bloquear el input.

**Reglas de negocio:**
- **RN-07.1 Estados del texto objetivo:** correcto, incorrecto, transposición (`⇄`), pendiente de resolución (`?` ámbar), actual (cursor), no escrito, corregido (subrayado). No depender solo del color.
- **RN-07.2 Chip de transposición:** mostrar "⇄ Transposición: escribiste «an», esperaba «na»" en el plano del par; se desvanece tras ~2 s o al corregir; registrado en la sesión.
- **RN-07.3 Sonidos:** eventos `click` (cada pulsación física relevante de tecla de carácter, espacio, enter o backspace, incluso si el carácter resulta erróneo; se excluyen repeticiones, dead keys intermedias y dígitos de Alt code), `error` (sustitución/diacrítico/case/space, se superpone al click si aplica), `transposition` (distinto del error o variante), `complete` (sesión completada), `streak` (hito). Opinión default: click suave; error discreto; no cansar.
- **RN-07.4 Motor de audio:** Web Audio API. `AudioContext` se crea/reanuda tras gesto del usuario. Usar buffers predecodificados o síntesis parametrizada por oscilador/ruido con envelope; nunca crear `Audio`/contexto por pulsación. Latencia objetivo P95 < 50 ms.
- **RN-07.5 Paquetes de sonido:** `synth` (default, generado por código, sin activos externos) y packs opcionales **incluidos en el build** en `public/sounds/<pack>/` con manifiesto JSON (nombre, autor, licencia CC0/CC-BY/etc., archivos por evento). La importación de packs por el usuario es v1.1. Solo incluir packs con licencia compatible y documentada; no depender de suscripciones externas ni descargar en runtime.
- **RN-07.6 Configuración de sonido:** mute global, volumen 0–100, toggle por evento, selector de pack, botón de prueba. Default: sonido activado tras onboarding, volumen moderado.
- **RN-07.7 Sin audio:** si AudioContext falla o el usuario silencia, todo el feedback sigue disponible visualmente; no hay errores de sesión.
- **RN-07.8 Sin distracciones:** no animaciones continuas; respetar `prefers-reduced-motion` (desactivar transiciones/animaciones no esenciales).

**Criterios de aceptación:**
- AC-07.1 El feedback visual aparece en el siguiente frame tras el evento (P95 < 50 ms en equipo de referencia).
- AC-07.2 El click de tecla suena en ≤ 50 ms desde la pulsación (medido con `performance.now()`), salvo que esté silenciado.
- AC-07.3 `mute=true` silencia todos los sonidos; la preferencia persiste.
- AC-07.4 Error y transposición son distinguibles por sonido y por indicador visual.
- AC-07.5 La app funciona sin red con el pack `synth`.
- AC-07.6 Un pack con manifiesto inválido se rechaza con mensaje claro.

---

### FR-08 — Progreso, estadísticas e historial (M)

**Descripción:** medir, guardar y visualizar el avance de forma útil y accionable.

**Reglas de negocio:**
- **RN-08.1 Persistencia local:** IndexedDB (Dexie). Stores mínimos: `sessions`, `keystrokeEvents`, `keyStats`, `wordStats`, `bigramStats`, `contentTexts`, `settings`, `progress`, `meta` (ver §6.7). Sin backend ni identidad.
- **RN-08.2 Sesión:** resumen desnormalizado con `id`, `kind`, `startedAt`, `endedAt`, `durationActiveMs`, `contentId?`, `contentHash?`, `contentTitle?`, `lessonId?`, `policy`, `metrics { grossWpm, netWpm, cpm, accuracy, consistency, correctChars, errorChars, totalCharKeystrokes, errorEvents, errorsByType, corrections, physicalKeypresses }`, `statsDelta { perKey, perBigram, perWord, dailyChars, activeMs }`, `status` (`completed|timeout|aborted|abandoned`), `tooShort` (bool: `activeMs < 5000`).
- **RN-08.3 Historial:** lista paginada con filtros por fecha, tipo, idioma, texto/lección; detalle de sesión con texto objetivo, errores marcados y desglose (si los eventos crudos están retenidos).
- **RN-08.4 Dashboard:** racha actual/mejor, minutos practicados, lecciones completadas, evolución de WPM/precisión (7/30/90 días), precisión media, consistencia, top 5 errores, recomendaciones ("practicar transposiciones `na`/`an`").
- **RN-08.5 Mapa de calor:** por tecla y por dedo con dos vistas: volumen (`attempts`) y tasa de error (`errorRate`); tooltip con métricas y dedo asignado.
- **RN-08.6 Desglose por tipo de error:** sustitución, transposición, diacrítico, mayúscula, espacio; evolución temporal.
- **RN-08.7 Retención:** eventos crudos (`keystrokeEvents`) se guardan por defecto 90 días o 200 sesiones (configurable); luego se compactan a agregados (`keyStats`, `bigramStats`, `wordStats`, `sessions`). Los agregados se conservan indefinidamente hasta reinicio.
- **RN-08.8 Cálculo incremental:** los agregados se actualizan al cerrar la sesión en una transacción; el dashboard no recalcula desde cero todo el histórico en cada render.
- **RN-08.9 Consistencia y rendimiento:** con 1 año simulado (500 sesiones), dashboard < 200 ms; historial pagina de 25.

**Criterios de aceptación:**
- AC-08.1 Las métricas mostradas coinciden con las fórmulas de §5.2 en tests de vectores conocidos.
- AC-08.2 Exportar → borrar datos → importar restaura el 100 % de sesiones, agregados, contenido importado y ajustes.
- AC-08.3 El mapa de calor resalta las teclas/dedos con mayor tasa de error.
- AC-08.4 El detalle de una sesión reciente muestra los errores clasificados.
- AC-08.5 El dashboard con datos simulados de 500 sesiones responde < 200 ms.

---

### FR-09 — Persistencia, respaldo y migraciones (M)

**Descripción:** garantizar que el progreso no se pierda y que los datos sean portables.

**Reglas de negocio:**
- **RN-09.1 Export JSON** `Dactilo-backup@1` con `schemaVersion`, `exportedAt`, `appVersion`, `checksum` (SHA-256 del payload canónico), `data { settings, progress, sessions, keystrokeEvents?, keyStats, wordStats, bigramStats, contentTexts, layouts? }` (`contentTexts` = textos de usuario; los built-in no se exportan porque viven en el bundle). Por defecto excluir eventos crudos si el archivo es muy grande; opción "exportar completo".
- **RN-09.2 Import JSON:** validar esquema + checksum + versión. Si `schemaVersion` es menor, aplicar migraciones; si es mayor, rechazar con aviso. Elegir:
  - `replace`: reemplaza todo con backup automático previo y restaura las tablas tal cual.
  - `merge` (idempotente): sesiones y contenido de usuario se unen por `id`; si el `id` ya existe se conserva el registro local (o el de `updatedAt` mayor si es contenido editable) y **no se duplica**. Para estadísticas, se ignoran los agregados del backup y se pliegan únicamente los `statsDelta` de las sesiones nuevas (ids no presentes localmente) en `keyStats`/`bigramStats`/`wordStats`/`progress`; así importar dos veces el mismo backup no duplica contadores. Ajustes: se conservan los locales; favoritos/hidden se unen. La política está documentada y testeada (roundtrip + doble import).
- **RN-09.3 Backup automático previo a operaciones destructivas** (import replace, reset): guardar copia en store `backups` o descargar archivo; retención de los últimos 3.
- **RN-09.4 Reset de progreso:** requiere confirmación explícita (escribir `BORRAR` o doble confirmación); ofrece exportar antes; no borra el contenido built-in.
- **RN-09.5 IndexedDB no disponible** (modo privado/navegador bloqueado): modo efímero en memoria con banner persistente; exportar manual disponible; no prometer persistencia.
- **RN-09.6 Migraciones:** versionado de esquema con función pura `migrate(fromVersion, toVersion, data)`; tests de migración v1→vN; backup antes de migrar.
- **RN-09.7 Persistencia del navegador y recordatorio:** solicitar `navigator.storage.persist()` tras onboarding/primera sesión; mostrar uso/estimación de almacenamiento en Ajustes; actualizar `settings.lastExportAt` en cada export y mostrar recordatorio no intrusivo si han pasado >30 días desde el último backup.

**Criterios de aceptación:**
- AC-09.1 Roundtrip export→import produce métricas idénticas.
- AC-09.2 Import con checksum inválido se rechaza sin modificar datos.
- AC-09.3 Import `replace` solicita confirmación y crea backup automático.
- AC-09.4 Modo sin IndexedDB muestra banner y permite usar la app sin crash.

---

### FR-10 — Onboarding y calibración (M)

**Descripción:** primera experiencia guiada y corta que deja la app lista y registra un baseline.

**Reglas de negocio:**
- **RN-10.1 Pasos:** bienvenida + privacidad local → confirmar teclado físico (ANSI US; heurística informativa, nunca bloqueante) → confirmar layout lógico (default `en-US`) → prueba opcional de calibración de ~20 s con fila base para `baseline.typing` (WPM, precisión) → preferencias rápidas (sonido on/off con preview, manos visibles, tema) → guardar.
- **RN-10.2 Reanudable:** si se cierra a mitad, al volver se retoma el paso pendiente.
- **RN-10.3 Saltar calibración:** permitido; `baseline.typing` queda `null` y se puede hacer después desde ajustes. `baseline.technical` queda reservado hasta que se cumpla RN-10.6.
- **RN-10.4 No usar APIs no disponibles como requisito:** `navigator.keyboard` puede no existir; usar preguntas/confirmación visual.
- **RN-10.5 Duración objetivo:** ≤ 3 minutos completo; ≤ 1 minuto si se salta calibración.
- **RN-10.6 Baseline técnico automático:** al completar por primera vez una sesión válida (`completed` o `timeout`, `!tooShort`) de un texto con `topic=architecture`, `language=en`, `wordCount >= 80`, se guarda `progress.baseline.technical = { contentId, wpmNet, accuracy, at }` si aún es `null`. No se sobrescribe automáticamente; Ajustes permite recalibrarlo. OB-04 se compara contra este baseline, no contra la fila base.

**Criterios de aceptación:**
- AC-10.1 Completar onboarding crea `Settings` y `Progress.baseline.typing` (o `null` si se saltó).
- AC-10.2 Cerrar a mitad y reabrir retoma el paso pendiente.
- AC-10.3 Saltar calibración deja la app usable y `baseline.typing` `null`; `baseline.technical` permanece `null` hasta el primer texto técnico válido.

---

### FR-11 — Configuración e internacionalización de UI (M; multiperfil S en v2)

**Reglas de negocio:**
- **RN-11.1 Ajustes:** tema (`light|dark|system`), tamaño de fuente (escala), familia (`system|mono|dislexia-amigable` si se incluye fuente con licencia), paleta de dedos, `handsMode`, sonido, `translationPolicy`, `altCodeHints`, política de práctica por defecto, umbral de inactividad, retención de eventos, idioma de UI (`es|en`, default `es`).
- **RN-11.2 Persistencia inmediata:** cambios de ajustes se guardan al instante (debounce) y aplican en vivo.
- **RN-11.3 Multiperfil:** fuera de MVP; el modelo incluye `profileId` (default `"local"`) para no romper datos en v2.
- **RN-11.4 i18n UI:** español e inglés; fechas/números con `Intl`; el idioma del contenido es independiente del idioma de UI.
- **RN-11.5 Fuentes:** preferir self-host; si se incluye OpenDyslexic u otra, verificar licencia y añadir atribución. Default: fuente del sistema/monoespaciada para el texto de práctica.

**Criterios de aceptación:**
- AC-11.1 Tema, fuente y paleta persisten y aplican en caliente.
- AC-11.2 Cambiar idioma de UI no altera el contenido ni las métricas.
- AC-11.3 Ajustes inválidos (p. ej. volumen fuera de rango) se corrigen con validación visible.

---

### FR-12 — Accesibilidad y responsive (M)

**Reglas de negocio:**
- **RN-12.1** Objetivo WCAG 2.2 AA: contraste ≥ 4.5:1 texto normal / 3:1 texto grande y componentes UI, foco visible, jerarquía de encabezados, landmarks, etiquetas de formulario.
- **RN-12.2** Toda la app operable con teclado (Tab/Shift+Tab/Enter/Esc); atajos documentados: `Esc` pausa/menú, `F1` ayuda de dedos, `F2` mostrar/ocultar traducción en pausa, `Ctrl+Enter` continuar; nunca interceptar teclas imprimibles del texto objetivo.
- **RN-12.3** No depender solo del color: estados con icono/patrón/texto; paletas alternativas de dedos.
- **RN-12.4** Región de escritura accesible: `<input type="text">` real, enfocable y visualmente discreto (no `display:none`), con `aria-label` y `aria-describedby` hacia la instrucción actual; anuncios `aria-live` con throttling y opcionales (ver ADR-001 §6 y §13).
- **RN-12.5** `prefers-reduced-motion` y override manual: desactivar animaciones/transiciones no esenciales y flashes intensos.
- **RN-12.6** Responsive: escritorio prioritario; tablet/móvil permiten ver progreso/ajustes/biblioteca y practicar con teclado externo; mensaje claro en táctil sin teclado físico.
- **RN-12.7** Zoom 200 % sin pérdida de funcionalidad en pantallas de práctica/estadísticas.

**Criterios de aceptación:**
- AC-12.1 Axe: 0 errores críticos/serios en Onboarding, Práctica, Biblioteca, Dashboard y Ajustes.
- AC-12.2 Todos los flujos principales completables solo con teclado (salvo escritura del texto objetivo que naturalmente usa teclas).
- AC-12.3 `prefers-reduced-motion` elimina animaciones no esenciales.
- AC-12.4 Contraste verificado en tema claro y oscuro.

---

### FR-13 — PWA, offline y rendimiento percibido (M)

**Reglas de negocio:**
- **RN-13.1** Service Worker (Angular `@angular/service-worker` o plugin equivalente según ADR) precachea shell y assets estáticos; `manifest.webmanifest` con nombre, iconos 192/512, `display: standalone`, `theme_color`; instalable en Chrome/Edge.
- **RN-13.2** Tras la primera carga completa, todos los flujos MVP funcionan sin red (incluidos sonidos `synth`, contenido semilla, guardado local, export/import).
- **RN-13.3** Actualización controlada: detectar nueva versión y mostrar aviso "Nueva versión disponible — recargar" sin perder sesión en curso (o aplicar al cerrar).
- **RN-13.4** Sin recursos externos críticos (fuentes/iconos/sonidos) en runtime; todo self-hosted.
- **RN-13.5** Objetivos de rendimiento: FCP < 1.5 s en escritorio con red rápida/cache; interacción de tecleo P95 < 50 ms; bundle inicial JS gzip **objetivo ≤ 250 KB; alarma 350 KB** (ADR-001 §15), contenido y packs lazy-loaded.

**Criterios de aceptación:**
- AC-13.1 Con red desactivada tras primera carga, se puede iniciar práctica, completar una lección, ver stats y exportar.
- AC-13.2 Lighthouse PWA instalable y offline OK.
- AC-13.3 La UI no bloquea el hilo principal en cada pulsación (sin re-render de toda la biblioteca).

---

## 4. Casos de uso detallados

> Formato: actor, precondiciones, flujo principal, flujos alternativos, excepciones, postcondiciones, criterios de aceptación.

### UC-01 — Configuración inicial y calibración

- **Actor:** Usuario nuevo (P1).
- **Precondiciones:** primera visita; no existe `Settings` (o `onboardingCompleted=false`).
- **Flujo principal:**
  1. La app muestra bienvenida y aviso de privacidad local ("tus datos quedan en este navegador").
  2. Muestra el teclado ANSI US detectado/configurado y pide confirmación; permite abrir vista previa del diagrama.
  3. Confirma layout lógico `en-US` (con nota sobre Alt codes para español).
  4. Ofrece prueba de calibración de 20 s (opcional): texto de fila base; al terminar calcula `baseline.typing` (WPM/precisión) y lo muestra.
  5. Preferencias rápidas: sonido activar/silenciar con botón de prueba, manos `always/error/hidden`, tema `system/light/dark`.
  6. Guarda `Settings`, `Progress.baseline.typing` (o `null`), `onboardingCompleted=true`; navega a Inicio. `baseline.technical` se llenará automáticamente al completar el primer texto técnico válido (FR-10 RN-10.6).
- **Alternativos:**
  - A1: usuario salta calibración → `baseline.typing` `null`, puede calibrar después en Ajustes.
  - A2: usuario ya tiene backup → ofrece "Importar backup" desde bienvenida.
- **Excepciones:**
  - E1: IndexedDB no disponible → banner de modo efímero y continuar.
  - E2: dispositivo sin teclado físico (solo táctil) → aviso; permitir explorar biblioteca/ajustes, practicando solo con teclado externo.
  - E3: cierre inesperado → al reabrir se retoma el onboarding.
- **Postcondiciones:** perfil local inicializado y persistido (o banner efímero).
- **AC:** AC-UC-01.1 completar en ≤ 3 min; AC-UC-01.2 `baseline.typing` visible en Dashboard (o estado "sin calibrar"); AC-UC-01.3 reanudación correcta; AC-UC-01.4 `baseline.technical` se registra al completar el primer texto técnico válido.

### UC-02 — Lección guiada con guía de dedos

- **Actor:** Usuario (P1).
- **Precondiciones:** onboarding completado; lección desbloqueada.
- **Flujo principal:**
  1. Usuario elige lección (p. ej. "Fila base: F y J") en la ruta de aprendizaje.
  2. Pantalla de práctica muestra: objetivo, progreso, teclado con `next` resaltado y overlay de manos; instrucción "Escribe la tecla **f** con tu dedo **índice izquierdo**".
  3. Usuario pulsa `f`: sonido click, tecla feedback correcto, avanza el cursor; manos actualizan al siguiente dedo.
  4. Al completar con precisión ≥ umbral, se muestra pantalla de resultados (WPM, precisión, errores, estrellas 1–3) y se desbloquea la siguiente lección.
- **Alternativos:**
  - A1: error simple → feedback rojo + sonido error + rebote de mano/tecla; en `strict` no avanza hasta corregir.
  - A2: transposición detectada → chip `⇄`, sonido de transposición; en `strict` pide corregir ambos caracteres.
  - A3: pausa con `Esc` → se detiene el tiempo activo y se muestra menú (Reanudar/Reiniciar/Salir).
  - A4: repetir lección.
- **Excepciones:**
  - E1: ventana pierde foco → auto-pausa; al volver, pide clic/tecla para reanudar.
  - E2: tecla sin carácter (Shift aislado) → se registra como diagnóstico, no penaliza.
  - E3: layout físico no cargado → fallback embebido + aviso en consola; nunca bloquear sesión.
- **Postcondiciones:** `Session` tipo `lesson` guardada; `keyStats/bigramStats/wordStats` actualizados; progreso de lección actualizado; racha actualizada.
- **AC:** AC-UC-02.1 dedo indicado coincide con mapa; AC-UC-02.2 precisión insuficiente no desbloquea y ofrece repetir; AC-UC-02.3 resultados persistidos tras recarga.

### UC-03 — Práctica con texto técnico bilingüe y traducción opcional

- **Actor:** P1/P2.
- **Precondiciones:** biblioteca con al menos un texto `topic=architecture`, `language=en`, con traducción `es`.
- **Flujo principal:**
  1. Usuario abre Biblioteca, filtra `architecture`/nivel y elige "Hexagonal Architecture".
  2. Ve detalle: título, nivel, duración estimada, tags, fuente/licencia, glosario y botón "Practicar".
  3. Inicia práctica en política `tolerant` (por defecto para textos); se teclea el párrafo actual en inglés.
  4. Si necesita ayuda, pulsa "Traducción" o `F2` (o pausa con `Esc`): se muestra la traducción al español del párrafo actual y el glosario; al cerrar, reanuda.
  5. Al completar: resultados, errores, opciones "Repetir", "Siguiente texto", "Practicar solo lo fallado".
- **Alternativos:**
  - A1: `translationPolicy=side` → panel lateral fijo con traducción del párrafo actual.
  - A2: `translationPolicy=hidden` → traducción solo en detalle previo; durante práctica no se ofrece.
  - A3: usuario elige practicar un solo párrafo o el texto completo.
- **Excepciones:**
  - E1: texto con caracteres no representables en layout activo → aviso antes de iniciar y opciones.
  - E2: sin traducción disponible → botón deshabilitado con tooltip "Sin traducción".
- **Postcondiciones:** `Session` tipo `content`; stats de palabras/bigramas actualizadas; opción de marcar favorito.
- **AC:** AC-UC-03.1 la traducción mostrada corresponde al párrafo actual; AC-UC-03.2 el texto objetivo no cambia al abrir/cerrar traducción; AC-UC-03.3 "Practicar solo lo fallado" genera drill con palabras fallidas; AC-UC-03.4 sesión guarda `contentId` + `contentHash`.

### UC-04 — Práctica de español con códigos Alt

- **Actor:** P1/P4.
- **Precondiciones:** layout lógico `en-US`; drill de español disponible; `altCodeHints` activado (default true para drills de español).
- **Flujo principal:**
  1. Usuario elige drill "Español: ñ y tildes".
  2. Objetivo muestra `mañana`; al llegar a `ñ`, la guía resalta `Alt` + teclas `1`,`6`,`4` y muestra "Alt+164 = ñ".
  3. Usuario mantiene `Alt` (pulgar izquierdo) y teclea `164` en numpad (mano derecha); al soltar, aparece `ñ`.
  4. El motor recibe `CharIntent('ñ', producedBy='altcode')`, lo marca correcto y avanza una posición (no cuatro).
  5. Al finalizar, resultados con desglose de producción (`altcode`, `ime`, `deadkey`, `layout`).
- **Alternativos:**
  - A1: usuario usa IME/dead key o pega con layout distinto que produce `ñ` directamente → se acepta como `CORRECT`; se registra el método.
  - A2: código Alt alternativo con cero inicial (p. ej. `Alt+0241`) → aceptado si el SO lo produce.
  - A3: hints desactivados → el drill funciona igual y solo muestra el carácter objetivo.
- **Excepciones:**
  - E1: el navegador no emite `input` para el Alt code y el buffer interno lo detecta → se maneja por `keydown/keyup`; no doble conteo.
  - E2: código desconocido → diagnóstico `unknown-altcode` / `char-not-produced`, aviso "El código Alt no produjo un carácter"; no penaliza posición.
  - E3: usuario escribe `n` en lugar de `ñ` → `DIACRITIC` (error); puede corregir.
- **Postcondiciones:** `Session` tipo `drill`; stats de producción actualizadas; errores de diacríticos registrados.
- **AC:** AC-UC-04.1 `Alt+164` correcto sin errores de teclas intermedias; AC-UC-04.2 IME también correcto; AC-UC-04.3 desglose de métodos visible.

### UC-05 — Práctica adaptativa de transposiciones

- **Actor:** P1.
- **Precondiciones:** al menos 5 transposiciones registradas o bigramas/words con `errorRate > 0`; datos suficientes de práctica.
- **Flujo principal:**
  1. En Inicio/Dashboard aparece recomendación: "Practicar `na`/`an` (12 errores) — 3 min".
  2. Usuario inicia; el generador crea un drill combinando palabras/ejercicios con esos bigramas/palabras (`pagina`, `ventana`, `mañana` si aplica) sin caracteres fuera del layout.
  3. Práctica en `strict` o `tolerant` según preferencia de drill; al terminar se actualizan `bigramStats/wordStats` y el estado SRS.
  4. La recomendación siguiente se recalcula; si se acierta consistentemente, el intervalo de repaso aumenta.
- **Alternativos:**
  - A1: sin datos suficientes → mostrar "Completa algunas sesiones para recomendaciones personalizadas" y ofrecer lección de transposiciones comunes.
  - A2: usuario elige manualmente un bigrama en "Zona de práctica".
- **Excepciones:**
  - E1: datos corruptos o insuficientes → fallback a lista curada de pares comunes en inglés/español.
- **Postcondiciones:** stats y agenda SRS actualizadas; recomendación recalculada.
- **AC:** AC-UC-05.1 al menos 80 % de los ejercicios contienen los bigramas/palabras recomendados; AC-UC-05.2 tras acierto el intervalo aumenta y tras error vuelve a 1 día; AC-UC-05.3 no se recomiendan ítems dominados.

### UC-06 — Añadir o importar un texto

- **Actor:** P1/P3.
- **Precondiciones:** ninguno (no requiere sesión activa).
- **Flujo principal:**
  1. Biblioteca → "Añadir texto".
  2. Elige método: Formulario / Pegar texto / Importar JSON / Importar Markdown.
  3. Ingresa o pega el contenido; opcionalmente añade traducción por párrafos, glosario, metadatos y licencia.
  4. La app valida (Zod, longitud, caracteres representables) y muestra preview.
  5. Usuario confirma "Guardar"; el texto aparece en la biblioteca.
  6. Ofrece "Practicar ahora" o "Volver a biblioteca".
- **Alternativos:**
  - A1: importación múltiple JSON con preview por cada texto y "guardar todos".
  - A2: guardar sin traducción y añadirla después editando.
- **Excepciones:**
  - E1: JSON/Markdown inválido → error detallado, no guarda.
  - E2: texto vacío o solo espacios → validación impide guardar.
  - E3: texto muy grande → aviso y sugerencia de dividir.
  - E4: caracteres no representables → aviso con opciones (practicar partes representables, cambiar layout, usar IME/Alt codes).
- **Postcondiciones:** `ContentText` guardado en IndexedDB con `contentHash` y `source.license`.
- **AC:** AC-UC-06.1 texto pegado visible y practicable de inmediato; AC-UC-06.2 validaciones impiden guardar inválidos; AC-UC-06.3 la traducción por párrafo se alinea correctamente.

### UC-07 — Test cronometrado

- **Actor:** P1.
- **Precondiciones:** onboarding completado.
- **Flujo principal:**
  1. Usuario elige Test cronometrado y duración (15/30/60/120 s).
  2. Se muestra texto (de biblioteca, drill o generado) y cuenta atrás; política `free`, sin Backspace.
  3. Al pulsar la primera tecla empieza el tiempo; el texto avanza; errores se marcan pero no bloquean.
  4. Al vencer el tiempo o completar el texto, se muestran resultados: WPM bruto/neto, CPM, precisión, consistencia, errores por tipo, top palabras falladas.
  5. Opciones: repetir, practicar falladas, volver.
- **Alternativos:** A1: usuario abandona con `Esc` → confirmación; sesión se guarda como `aborted` si tuvo ≥5 s activos.
- **Excepciones:** E1: cambio de pestaña → pausa automática y se reanuda con cuenta atrás de 3 s (opcional); no consume tiempo.
- **Postcondiciones:** `Session` tipo `test` guardada (si duración activa ≥5 s).
- **AC:** AC-UC-07.1 el tiempo se detiene exactamente al vencer; AC-UC-07.2 Backspace no modifica el texto comprometido; AC-UC-07.3 resultados coinciden con fórmulas.

### UC-08 — Pausar y reanudar sesión

- **Actor:** P1.
- **Precondiciones:** sesión activa.
- **Flujo principal:** usuario pulsa `Esc` o cambia de ventana → se pausa el cronómetro activo y se muestra overlay (Reanudar / Reiniciar / Salir). Al reanudar, el foco vuelve al área de captura y el tiempo continúa.
- **Alternativos:** cierre accidental de pestaña → al volver, si la sesión era larga y había snapshot, ofrecer reanudar desde el inicio del párrafo o descartar (MVP: no recuperar sesión en curso; solo advertir en `beforeunload`).
- **Excepciones:** inactividad > 5 min → se cierra como `abandoned` con datos parciales.
- **Postcondiciones:** sesión pausada/reanudada o cerrada; no se cuentan intervalos de pausa en `activeMinutes`.
- **AC:** AC-UC-08.1 pausar no suma tiempo activo; AC-UC-08.2 el estado del texto no se pierde.

### UC-09 — Revisar progreso e historial

- **Actor:** P1.
- **Precondiciones:** al menos una sesión válida.
- **Flujo principal:**
  1. Dashboard: racha, minutos, WPM neto actual/mejor, precisión media, consistencia, evolución 7/30 días.
  2. Pestaña Teclas: mapa de calor por tecla y mano/dedo (volumen/tasa de error), top dedos débiles.
  3. Pestaña Errores: desglose por tipo, top bigramas/palabras con error y transposiciones.
  4. Pestaña Historial: filtros y lista; clic en sesión → detalle con errores marcados (si retenidos) o resumen.
- **Alternativos:** A1: sin datos → estados vacíos con CTA a primera lección/calibración. A2: exportar CSV (v2).
- **Excepciones:** eventos crudos compactados/purgados → detalle muestra resumen y aviso.
- **Postcondiciones:** ninguna (solo lectura).
- **AC:** AC-UC-09.1 métricas coinciden con fórmula; AC-UC-09.2 filtros funcionan; AC-UC-09.3 tooltips accesibles por teclado.

### UC-10 — Exportar e importar respaldo

- **Actor:** P1.
- **Precondiciones:** app con datos (export) / archivo de backup válido (import).
- **Flujo principal (export):** Ajustes → Datos → Exportar JSON → descarga `Dactilo-backup-YYYYMMDD.json`; snackbar "Backup generado".
- **Flujo principal (import):** Ajustes → Datos → Importar JSON → seleccionar archivo → validación (esquema, checksum, versión) → resumen de contenido (sesiones, textos, fecha) → elegir `Reemplazar` o `Fusionar` → confirmación → backup automático → aplicar → recargar estado → snackbar.
- **Alternativos:** A1: exportar sin eventos crudos (default) / completo (checkbox).
- **Excepciones:** E1: archivo inválido/checksum incorrecto → error y no se toca nada; E2: versión futura → rechazar con explicación; E3: cuota de IndexedDB insuficiente → error y sugerir exportar/liberar espacio.
- **Postcondiciones:** datos restaurados/fusionados; versión de esquema actual; backup previo conservado.
- **AC:** AC-UC-10.1 roundtrip idéntico; AC-UC-10.2 merge conserva sesiones y elige `updatedAt` más reciente; AC-UC-10.3 cancelar no cambia nada.

### UC-11 — Configurar sonido

- **Actor:** P1.
- **Flujo principal:** Ajustes → Sonido → toggles por evento (`click`, `error`, `transposition`, `complete`, `streak`) con botón "Probar" → slider volumen → selector de pack (`synth` default; packs disponibles) → cambios aplicados y persistidos.
- **Alternativos:** A1: mute global accesible desde la barra de práctica (icono altavoz); A2: importar pack JSON + archivos (fase posterior) con validación de manifiesto/licencia.
- **Excepciones:** E1: AudioContext bloqueado hasta gesto → botón "Probar" actúa como gesto; E2: archivo de pack inválido → error.
- **Postcondiciones:** preferencias guardadas; reproducción de prueba.
- **AC:** AC-UC-11.1 preview respeta volumen/mute; AC-UC-11.2 preferencias persisten; AC-UC-11.3 no suena nada con mute.

### UC-12 — Cambiar layout de teclado (físico/lógico)

- **Actor:** P1/P4.
- **Precondiciones:** onboarding completado.
- **Flujo principal:** Ajustes → Teclado → sección Layout físico (ANSI US 96 % por defecto; solo lectura en MVP; en v1.1 importar layout) y Layout lógico (`en-US`; opciones futuras LatAm/ES/US-Intl). Al seleccionar, se muestra preview del mapeo de teclas afectadas (p. ej. `;` → `ñ` en LatAm). Guardar → diagrama conserva posiciones/dedos y actualiza leyendas; los drills advierten si el contenido no es representable.
- **Alternativos:** A1: "Probar layout" con texto de ejemplo de 10 s.
- **Excepciones:** E1: layout lógico incompatible con texto en curso → no aplicar en sesión activa; aplicar al finalizar.
- **Postcondiciones:** ajustes persistidos; nuevos mapeos usados en sesiones siguientes.
- **AC:** AC-UC-12.1 cambio de layout lógico no mueve teclas físicas ni dedos; AC-UC-12.2 preview refleja cambios; AC-UC-12.3 no se puede cambiar durante sesión activa sin confirmar.

### UC-13 — Configurar accesibilidad

- **Actor:** P1.
- **Flujo principal:** Ajustes → Accesibilidad → tamaño de fuente/escala, fuente de texto, paleta de dedos (default/deuteranopia/protanopia/tritanopia), reducir movimiento (auto/manual), anuncios de dedo, contraste → cambios aplicados en vivo con preview.
- **Alternativos:** detección inicial de `prefers-reduced-motion` y `prefers-color-scheme`.
- **Excepciones:** fuente solicitada no disponible → fallback del sistema con aviso.
- **Postcondiciones:** preferencias guardadas.
- **AC:** AC-UC-13.1 foco visible en todos los controles; AC-UC-13.2 estados no dependen solo de color; AC-UC-13.3 anuncios no saturan (throttle); AC-UC-13.4 zoom 200 % usable.

### UC-14 — Gestionar contenido de la biblioteca

- **Actor:** P1.
- **Flujo principal:** Biblioteca → detalle de texto → Edit ar (si importado) / Duplicar (si built-in) → modificar metadatos/traducción/glosario → guardar; o Hide/Eliminar con confirmación.
- **Alternativos:** filtros/favoritos/búsqueda.
- **Excepciones:** eliminar texto referenciado por sesiones → permitido; historial conserva título/hash.
- **Postcondiciones:** biblioteca actualizada; sesiones históricas intactas.
- **AC:** AC-UC-14.1 duplicar built-in crea editable; AC-UC-14.2 hide desaparece de listas pero no del bundle; AC-UC-14.3 sesiones pasadas siguen mostrando resultados.

---

## 5. Reglas de negocio y métricas

### 5.1 Unidades de tiempo y pausas

- `activeMs`: suma de intervalos entre eventos de carácter consecutivos, excluyendo pausas mayores a `idleThresholdMs` (default 5000 ms). El primer intervalo empieza en el primer carácter; el último termina en el último carácter o fin de sesión.
- `activeMinutes = activeMs / 60000`.
- Cambios de pestaña/ventana pausan automáticamente y **no** cuentan tiempo activo.
- Una sesión con `activeMs < 5000` no cuenta para racha ni historial de rendimiento (se marca `tooShort`), salvo tests de duración menor configurables (mínimo 5 s).

### 5.2 Fórmulas

| Métrica | Fórmula | Notas |
|---|---|---|
| **WPM bruto** | `totalCharKeystrokes / 5 / activeMinutes` | Incluye aciertos y errores de carácter; no incluye Backspace, modificadores, dígitos de Alt code ni teclas de navegación. |
| **WPM neto** | `correctCharsFinales / 5 / activeMinutes` | `correctCharsFinales`: caracteres de posiciones del objetivo cuyo último carácter comprometido coincide con el objetivo (en `strict`, los errores no comprometidos no restan; en `tolerant`/`free`, los caracteres incorrectos comprometidos no coinciden y no suman). Si no hay caracteres correctos, el valor es 0. No requiere `max(0, …)` porque el numerador nunca es negativo. |
| **CPM** | `correctCharsFinales / activeMinutes` | Caracteres correctos por minuto. |
| **Precisión** | `correctCharKeystrokes / (correctCharKeystrokes + wrongCharKeystrokes) * 100` | Cada pulsación de carácter (incluido el resultado de un Alt code/IME/dead key) cuenta como acierto o error de carácter. Las pulsaciones físicas intermedias de Alt code no entran aquí (se registran en `physicalKeypresses`). Errores corregidos con Backspace cuentan; re-teclear correcto suma acierto. Un par transpuesto suma 2 pulsaciones incorrectas. |
| **Consistencia** | `100 * (1 - min(1, σ/μ))` sobre velocidades por segundo | `μ` y `σ` de caracteres correctos por segundo en buckets de 1 s con ≥1 carácter; si <2 buckets **o μ = 0** → `null` (evita 0/0 = NaN). Acotado 0–100. |
| **Tasa de error por tecla/dedo/bigrama** | `errorEventsAsociados / attempts * 100` | Para tecla/dedo se asocia el error a la tecla física objetivo (o a la dedo de la tecla esperada). Para bigrama/palabra, al par/palabra del objetivo. |
| **Errores por 1000** | `errorEvents / totalCharKeystrokes * 1000` | Para comparativas. |

**Ejemplo de precisión:** objetivo `casa`, política `tolerant`, secuencia `c a x Backspace s a`. Pulsaciones de carácter: `c`(ok), `a`(ok), `x`(error), `s`(ok), `a`(ok) → 4/5 = 80 %. `corrections=1`, `errorEvents=1` (SUBSTITUTION), `correctCharsFinales=4`, el texto final es correcto.

**Transposición:** objetivo `pagina`, entrada `pagian` en `tolerant`: `p a g i` correctos, `a` y `n` forman el par transpuesto en posiciones 4–5 → 1 `errorEvents: TRANSPOSITION`, 2 pulsaciones incorrectas (`wrongCharKeystrokes=2`), `correctCharKeystrokes=4`, precisión = 4/(4+2) = 66.7 % si la sesión terminara ahí; WPM neto usa `correctCharsFinales` (posiciones 4–5 no coinciden → 4). En `strict` el par no avanza y el usuario corrige; mismas 2 pulsaciones erróneas + 2 correctas al reintentar.

### 5.3 Clasificación y prioridad de errores

> **Regla de `Backspace` sobre `PENDING_SWAP`:** cancelar el pendiente no es un error (el usuario borra su intento antes de comprometerlo). Un `Backspace` sin pendiente sigue las reglas de §5.4.

1. `CORRECT`: `input === target[p]` (después de NFC).
2. `PENDING_SWAP` (no es error aún): `p+1` existe, `input === target[p+1]` y `target[p+1] !== target[p]`.
3. `TRANSPOSITION`: al confirmarse el par `(input[p]=target[p+1] ∧ input[p+1]=target[p])` o al resolverse un `PENDING_SWAP` con éxito. **Un** `errorEvent` por par.
4. `DIACRITIC`: mismo esqueleto NFD sin marcas combinantes (`\p{M}`) y distinto conjunto de marcas. Ej.: `é`/`e`, `ñ`/`n`, `ü`/`u`.
5. `CASE`: `a.toLowerCase() === b.toLowerCase()` (plegado Unicode simple, independiente de locale) y `a !== b`. Ej.: `A`/`a`.
6. `SPACE`: uno es espacio (` `, `\t`, `\n`) y el otro no.
7. `SUBSTITUTION`: cualquier otra diferencia de carácter.
8. `CHAR_NOT_PRODUCED`: evento diagnóstico de teclas que no producen carácter; no es error de posición ni afecta precisión.

**Resolución de `PENDING_SWAP`:**
- Llega `c2` y `c2 === target[p]`: transposición confirmada. En `strict`: emitir `TRANSPOSITION`, no comprometer caracteres, cursor permanece en `p` (el usuario debe teclear `target[p]` y `target[p+1]` correctamente). En `tolerant`/`free`: emitir `TRANSPOSITION`, comprometer el par `(input[p], input[p+1])` (ambos incorrectos) y avanzar 2 posiciones.
- Llega `c2` distinto: el primer carácter se clasifica como error según prioridad 4–7 y se aplica la política (rechazar en `strict`, comprometer/avanzar en `tolerant`/`free`); luego `c2` se procesa contra la posición correspondiente.
- `Backspace` durante `PENDING_SWAP`: descarta el carácter pendiente y no genera error (`corrections++`, cursor permanece en `p`). Es la acción natural para borrar el primer carácter de un intento de transposición antes de que se confirme.
- Pausa explícita (`Esc`/blur), inactividad o cualquier intervalo de tiempo: el pendiente **se conserva** en el snapshot (es posicional, no temporal). La UI puede mostrar una ayuda visual tras ~1.5 s, pero **no** resuelve ni compromete nada por reloj.
- Finalización, aborto o agotamiento de tiempo con `PENDING_SWAP`: antes de cerrar la sesión, el carácter pendiente se clasifica como error según prioridad 4–7 (sin segundo carácter) y se registra como `errorEvent`/pulsación incorrecta; en `tolerant/free` se compromete si corresponde.
- `PENDING_SWAP` no se aplica si `p` es el último carácter del objetivo.

### 5.4 Políticas de avance

| Política | Error de carácter | Transposición confirmada | Backspace | Uso |
|---|---|---|---|---|
| `strict` | Se registra error y pulsación incorrecta; el carácter no se compromete; el cursor no avanza hasta acertar `target[p]`. | Se registra 1 `TRANSPOSITION` y 2 pulsaciones incorrectas; no avanza; el usuario debe teclear ambos caracteres en orden. | Opcional: retrocede al último carácter aceptado (configurable, default desactivado en lecciones para evitar borrar). | Lecciones, drills, adaptativa. |
| `tolerant` | Se registra error; el carácter incorrecto se compromete y el cursor avanza 1. | Se registra 1 `TRANSPOSITION`; se comprometen ambos caracteres y avanza 2. | Retrocede 1 carácter comprometido y permite reescribir; no borra errores históricos. | Textos, cuentos, práctica libre. |
| `free` | Se registra error; avanza 1. | Se registra 1 `TRANSPOSITION`; avanza 2. | Deshabilitado. | Test cronometrado. |

- En todas las políticas, `repeat=true` se ignora y las teclas no productoras de carácter no penalizan.
- El texto mostrado al usuario en `tolerant/free` refleja lo comprometido (incluidos errores), con marcas visuales; en `strict` solo se compromete lo correcto.

### 5.5 Sesión, racha y definiciones

- **Estados de sesión:** `completed` (objetivo completado), `timeout` (test cronometrado agotó tiempo), `aborted` (el usuario salió/finalizó antes de completar), `abandoned` (cierre automático por inactividad > `idleCloseMs`, default 5 min). `tooShort=true` si `activeMs < 5000` (flag, no estado).
- **Sesión válida:** `!tooShort` y `status ∈ {completed, timeout}`; las `aborted`/`abandoned` con ≥5 s cuentan para historial/estadísticas pero no para racha ni logros de finalización. Las `tooShort` se guardan opcionalmente como diagnóstico y no cuentan para métricas agregadas ni racha.
- **Racha diaria:** días locales consecutivos con ≥1 sesión válida; se actualiza al cerrar sesión; se rompe si pasa un día completo sin sesión. Guardar `{ current, best, lastActiveDate, freeze? }` (freeze fuera de MVP).
- **Lección superada:** completada con `accuracy >= minAccuracy` (default 95 %) en `strict`; desbloquea la siguiente según orden del currículo.
- **Palabra/bigrama/tecla dominados:**
  - Bigrama: `attempts >= 25` y `errorRate < 2 %`.
  - Palabra: `attempts >= 10` y `errorRate < 2 %` y sin transposición en sus últimos 3 intentos.
  - Tecla: `attempts >= 50` y `errorRate < 3 %`.
  - Dedo: agregado ponderado de sus teclas con al menos 100 intentos; `errorRate < 3 %`.
- **Mastery se recalcula** tras cada sesión; no se degrada automáticamente por inactividad en MVP, pero las recomendaciones priorizan ítems con `dueDate` vencida.

### 5.6 Registro de estadísticas

Por sesión se actualizan:
- `sessions`: resumen desnormalizado (§6.1) con `status`, `tooShort` y `statsDelta`.
- `keystrokeEvents`: eventos por carácter (tipo, posición, objetivo, entrada, `producedBy`, `fingerId`, `keyId`, `ts`, `latencyMs`, `corrected`). Deduplicados por `(sessionId, seq)`.
- `keyStats`, `wordStats`, `bigramStats`: agregados con `attempts`, `errors`, `errorEventsByType`, `errorRate`, `lastErrorAt`, `ef`, `intervalDays`, `repetitions`, `dueDate`, `lastReviewedAt`.
- `progress`: `streak`, `lessonsCompleted`, `unlockedLessons`, `totals`, `baseline { typing, technical }`, `dailyActivity` (fecha local → caracteres/ms), `favorites`, `hiddenBuiltInIds`.

**Asociación de errores a tecla/dedo:** un error se asocia a la tecla física objetivo esperada (`nextKeyId`) y su dedo; si el error se produce por una tecla pulsada distinta, también se registra `pressedKeyId` para análisis, pero el heatmap de "teclas débiles" usa la tecla objetivo. Para Alt codes, el error de diacrítico se asocia al carácter objetivo (pseudo-tecla `char:ñ`) y no penaliza las teclas físicas de dígitos; se guarda `producedBy` para reportes separados.

### 5.7 Adaptación y repetición espaciada (SRS)

- Unidades adaptativas: `bigram`, `word`, `key`, `char` (para diacríticos).
- Estado SRS por ítem: `ef` (facilidad, init 2.5, min 1.3), `intervalDays` (init 0), `repetitions`, `dueDate`, `lastReviewedAt`.
- Al revisar un ítem en una sesión (al menos 1 intento):
  - Sin error en el ítem: `repetitions++`; `intervalDays = repetitions===1 ? 1 : repetitions===2 ? 3 : Math.round(intervalDays * ef)`; `ef = max(1.3, ef + 0.1)`.
  - Con error: `repetitions = 0`; `intervalDays = 1`; `ef = max(1.3, ef - 0.2)`; `dueDate = now + 1 día`.
  - `dueDate = lastReviewedAt + intervalDays días` (hora local de práctica).
- Prioridad de selección para drills adaptativos: ítems con `dueDate <= now`, ordenados por `score = errorRate * log(attempts + 2) * (1 + transpositionWeight si aplica)`, luego ítems no dominados con `errorRate > 0`; completar con pares curados si faltan datos.
- Generación de drill: concatenar palabras/ejercicios que contienen los ítems; validar que todos los caracteres son representables en el layout lógico activo; longitud objetivo 30–90 s; mostrar al usuario los ítems a practicar.
- **MVP:** se implementa selección por `errorRate`/`transposition` y el scheduler SRS simplificado (`ef`, `intervalDays`, `repetitions`, `dueDate`) para que los intervalos se actualicen tras cada repaso; en v1.1 se añaden analítica/ajustes finos y visualización de la agenda SRS.

### 5.8 Reglas de contenido y licencias

- Texto semilla: autoría original del proyecto; licencia declarada `CC-BY-4.0` o `CC0-1.0`; conservar `source.author` y URL si existe.
- Traducciones semilla: originales del proyecto (no copiar traducciones editoriales con copyright).
- Cuentos: originales o de dominio público con traducción propia; no asumir que una traducción moderna es libre.
- Sonidos: `synth` generado por código es del proyecto; packs externos solo CC0/CC-BY con atribución y manifiesto; no usar assets de origen incierto.
- El usuario conserva la propiedad de sus textos importados; la app no los envía a ningún servidor.
- Al exportar un backup con contenido importado, incluir metadatos de licencia; al compartir textos built-in, mantener atribución.

---

## 6. Modelo de datos conceptual

### 6.1 Entidades

| Entidad | Campos clave | Relaciones |
|---|---|---|
| `Layout` | `id, name, physicalType ("ansi-us-96"), units, rows[], keys[], fingerMap` | 1—* `Key` |
| `Key` | `physicalKeyId (KeyboardEvent.code), row, col, width, height, legends{base,shift,alt?}, fingerId, hand, isHomeKey, zone ("main|numpad|arrows|fn")` | *—1 dedo |
| `LogicalMapping` | `id ("en-US"), name, map: modifiers+physicalKeyId → char` | usado por el motor para expectativas y leyendas |
| `Finger` | `id ("pinky-left", ...), hand ("left|right|both"), label{es,en}, colorToken` | — |
| `Lesson` | `id, order, title{es,en}, allowedKeys[], policy, minAccuracy, zones[], exercises[]` | 1—* `Exercise` |
| `Exercise` | `id, kind ("drill|words|text|bigram"), targetText, lang, tags[], altCodeHints?` | — |
| `ContentText` | `id, slug, title, language, level, difficulty, tags[], topic, wordCount, charCount, estimatedMinutes, source{name,author?,url?,license}, contentHash, segments[], glossary[], builtIn, createdAt, updatedAt` | 1—* `Segment` |
| `Segment` | `index, en, es?` | *—1 `ContentText` |
| `Session` | `id, profileId, kind, contentId?, contentHash?, contentTitle?, lessonId?, policy, startedAt, endedAt, durationActiveMs, status (completed|timeout|aborted|abandoned), tooShort, metrics{...}, statsDelta{...}, eventCount` | 1—* `KeystrokeEvent` |
| `KeystrokeEvent` | `id, sessionId, seq, position, targetChar, inputChar, outcome, producedBy, expectedKeyId?, pressedKeyId?, fingerId?, timestamp, latencyMs?, corrected, isPending` | *—1 `Session` |
| `KeyStat` | `keyId, attempts, correct, errors, errorRate, errorEventsByType{}, lastErrorAt, srs{ef,intervalDays,repetitions,dueDate,lastReviewedAt}` | — |
| `BigramStat` | `bigram, attempts, correct, errors, transpositions, errorRate, srs{...}` | — |
| `WordStat` | `word, lang, attempts, correct, errors, transpositions, errorRate, srs{...}` | — |
| `UserProgress` | `profileId, baseline{typing{wpm,accuracy,at}|null, technical{contentId,wpmNet,accuracy,at}|null}, lessonsCompleted[], unlockedLessons[], streak{current,best,lastActiveDate}, totals{activeMs,sessions,chars}, dailyActivity{}, favorites[], hiddenBuiltInIds[], onboardingStep?` | — |
| `Settings` | `profileId, uiLang, theme, palette, fontSizeScale, fontFamily, handsMode, sound{muted,volume,pack,events{...}}, translationPolicy, altCodeHints, defaultPolicy, idleThresholdMs, idleCloseMs, lastExportAt, retention{sessions,eventsDays}, showFingerHints, announceFingerHints, reduceMotion, onboardingCompleted` | — |
| `Backup` | `id, createdAt, reason, schemaVersion, payloadRef` | — |

### 6.2 Ejemplo de layout físico (fragmento, ANSI US 96 %)

```json
{
  "id": "ansi-us-96",
  "name": "ANSI US 96%",
  "physicalType": "ansi-us-96",
  "units": "u",
  "zones": ["main", "numpad", "arrows", "fn"],
  "keys": [
    {"physicalKeyId":"Backquote","row":"top","col":0,"width":1,"legends":{"base":"`","shift":"~"},"fingerId":"pinky-left","hand":"left","zone":"main"},
    {"physicalKeyId":"Digit1","row":"number","col":1,"width":1,"legends":{"base":"1","shift":"!"},"fingerId":"pinky-left","hand":"left","zone":"main"},
    {"physicalKeyId":"KeyQ","row":"top","col":2,"width":1,"legends":{"base":"q","shift":"Q"},"fingerId":"pinky-left","hand":"left","zone":"main"},
    {"physicalKeyId":"KeyA","row":"home","col":2,"width":1,"legends":{"base":"a","shift":"A"},"fingerId":"pinky-left","hand":"left","isHomeKey":false,"zone":"main"},
    {"physicalKeyId":"KeyF","row":"home","col":4,"width":1,"legends":{"base":"f","shift":"F"},"fingerId":"index-left","hand":"left","isHomeKey":true,"zone":"main"},
    {"physicalKeyId":"KeyJ","row":"home","col":7,"width":1,"legends":{"base":"j","shift":"J"},"fingerId":"index-right","hand":"right","isHomeKey":true,"zone":"main"},
    {"physicalKeyId":"Semicolon","row":"home","col":10,"width":1,"legends":{"base":";","shift":":"},"fingerId":"pinky-right","hand":"right","zone":"main"},
    {"physicalKeyId":"Enter","row":"home","col":12,"width":2.25,"legends":{"base":"Enter"},"fingerId":"pinky-right","hand":"right","zone":"main"},
    {"physicalKeyId":"ShiftLeft","row":"bottom","col":0,"width":2.25,"legends":{"base":"Shift"},"fingerId":"pinky-left","hand":"left","zone":"main"},
    {"physicalKeyId":"Space","row":"bottom","col":5,"width":6.25,"legends":{"base":" "},"fingerId":"thumb","hand":"both","zone":"main"},
    {"physicalKeyId":"Numpad4","row":"numpad","col":1,"width":1,"legends":{"base":"4"},"fingerId":"index-right","hand":"right","zone":"numpad"}
  ]
}
```

> La fuente de verdad final será `src/app/domain/keyboard/data/ansi-us-96.json` (importado por el dominio y por la UI) con todas las teclas (incluidas F1–F12, navegación, flechas y numpad). El esquema se valida con Zod.

### 6.3 Mapa tecla→dedo (ANSI US) y reglas de Shift

| Mano | Dedo | Teclas principales (`KeyboardEvent.code`) |
|---|---|---|
| Izquierda | Meñique (`pinky-left`) | `Backquote`, `Digit1`, `Tab`, `KeyQ`, `KeyA`, `CapsLock`, `KeyZ`, `ShiftLeft`, `ControlLeft`, `MetaLeft`, `Escape` (opcional) |
| Izquierda | Anular (`ring-left`) | `Digit2`, `KeyW`, `KeyS`, `KeyX` |
| Izquierda | Medio (`middle-left`) | `Digit3`, `KeyE`, `KeyD`, `KeyC` |
| Izquierda | Índice (`index-left`) | `Digit4`, `Digit5`, `KeyR`, `KeyT`, `KeyF`, `KeyG`, `KeyV`, `KeyB` |
| Izquierda | Pulgar (`thumb-left`) | `AltLeft` (para códigos Alt); `Space` acepta cualquiera de los dos pulgares |
| Derecha | Pulgar (`thumb-right`) | `Space` (por defecto); `AltRight`/`AltGr` opcional |
| Derecha | Índice (`index-right`) | `Digit6`, `Digit7`, `KeyY`, `KeyU`, `KeyH`, `KeyJ`, `KeyN`, `KeyM` |
| Derecha | Medio (`middle-right`) | `Digit8`, `KeyI`, `KeyK`, `Comma`, `Numpad5`, `Numpad2`, `Numpad8` |
| Derecha | Anular (`ring-right`) | `Digit9`, `KeyO`, `KeyL`, `Period`, `Numpad3`, `Numpad6`, `Numpad9` |
| Derecha | Meñique (`pinky-right`) | `Digit0`, `Minus`, `Equal`, `KeyP`, `BracketLeft`, `BracketRight`, `Backslash`, `Semicolon`, `Quote`, `Slash`, `Enter`, `Backspace`, `ShiftRight`, `ControlRight`, operadores de numpad (`NumpadDivide`, `NumpadMultiply`, `NumpadSubtract`, `NumpadAdd`, `NumpadEnter`) |
| Derecha | Índice (`index-right`) | Numpad: `Numpad0`, `Numpad1`, `Numpad4`, `Numpad7`, `NumpadDecimal` |

- **Fila base:** dedos índices sobre `F` y `J` (teclas con relieve); pulgares sobre `Space`.
- **Shift cruzado:** si la tecla objetivo pertenece a la mano izquierda, usar `ShiftRight` (meñique derecho); si pertenece a la mano derecha, usar `ShiftLeft` (meñique izquierdo). Caracteres con Shift se muestran con ambas teclas resaltadas: modificador + tecla base.
- **Numpad:** índice derecho para `1,4,7,0`; medio para `2,5,8`; anular para `3,6,9`; meñique para operadores y `Enter`; `NumpadDecimal` con índice o anular (se muestra índice por defecto).
- **Flechas y teclas de navegación** (`Arrow*`, `Insert`, `Delete`, `Home`, `End`, `PageUp`, `PageDown`): se muestran en el diagrama en zona `arrows`/`nav` **sin dedo asignado** por defecto; no se usan en lecciones ni en estadísticas de dedos en MVP. `Fn` y teclas multimedia se muestran inactivas.

### 6.4 Códigos Alt de referencia (Windows, layout US)

> El adaptador acepta el carácter producido por el SO/navegador o el buffer interno de numpad. La tabla es la configuración por defecto, editable en datos (`altCodes.json`) para permitir otras variantes.

| Carácter | Alt (numpad) | Alternativa con cero inicial |
|---|---|---|
| á | Alt+160 | Alt+0225 |
| Á | Alt+181 | Alt+0193 |
| é | Alt+130 | Alt+0233 |
| É | Alt+144 | Alt+0201 |
| í | Alt+161 | Alt+0237 |
| Í | Alt+214 | Alt+0205 |
| ó | Alt+162 | Alt+0243 |
| Ó | Alt+224 | Alt+0211 |
| ú | Alt+163 | Alt+0250 |
| Ú | Alt+233 | Alt+0218 |
| ñ | Alt+164 | Alt+0241 |
| Ñ | Alt+165 | Alt+0209 |
| ü | Alt+129 | Alt+0252 |
| Ü | Alt+154 | Alt+0220 |
| ¿ | Alt+168 | Alt+0191 |
| ¡ | Alt+173 | Alt+0161 |

- Si el SO produce un carácter distinto al esperado con un código, prevalece el carácter realmente producido (`beforeinput/input`); el buffer interno solo actúa como fallback.
- Los códigos Alt requieren teclado numérico (numpad) en la mayoría de configuraciones; la UI lo indica. El layout lógico `es-LatAm`/`es-ES` o `en-US-intl` evita esta necesidad y se ofrecerá como alternativa recomendada en fases posteriores.

### 6.5 Ejemplos de contenido

**Texto técnico bilingüe (JSON):**

```json
{
  "schema": "ContentTextBundle@1",
  "texts": [
    {
      "id": "arch-hexagonal-ports-adapters",
      "slug": "hexagonal-ports-and-adapters",
      "title": "Hexagonal Architecture: Ports and Adapters",
      "language": "en",
      "level": "intermediate",
      "difficulty": 3,
      "topic": "architecture",
      "tags": ["architecture", "hexagonal", "design"],
      "estimatedMinutes": 3,
      "source": { "name": "Original Dactilo", "author": "Dactilo Project", "license": "CC-BY-4.0", "url": "" },
      "segments": [
        {
          "index": 0,
          "en": "Hexagonal architecture separates the domain model from the outside world. Ports define what the application needs or offers, while adapters connect those ports to databases, HTTP clients, or user interfaces. The goal is simple: business rules should be testable without a framework and replaceable without a rewrite.",
          "es": "La arquitectura hexagonal separa el modelo de dominio del mundo exterior. Los puertos definen lo que la aplicación necesita u ofrece, mientras que los adaptadores conectan esos puertos a bases de datos, clientes HTTP o interfaces de usuario. El objetivo es simple: las reglas de negocio deben ser testeables sin un framework y reemplazables sin una reescritura."
        }
      ],
      "glossary": [
        { "term": "domain model", "translation": "modelo de dominio", "definition": "Representación de las reglas y conceptos centrales del negocio." },
        { "term": "port", "translation": "puerto", "definition": "Interfaz que expresa una necesidad o capacidad de la aplicación." },
        { "term": "adapter", "translation": "adaptador", "definition": "Implementación que conecta un puerto con una tecnología concreta." }
      ]
    }
  ]
}
```

**Drill de español (JSON):**

```json
{
  "id": "es-ene-basico",
  "title": "Español: ñ y Ñ",
  "kind": "drill",
  "language": "es",
  "level": "beginner",
  "tags": ["spanish", "diacritics", "altcode"],
  "policy": "strict",
  "altCodeHints": true,
  "targetTexts": [
    "mañana niño año España señal diseño",
    "El niño diseña una mañana soleña.",
    "AÑO, ÑANDÚ, SEÑAL, MAÑANA"
  ],
  "expectedChars": ["ñ", "Ñ"]
}
```

### 6.6 Esquema de backup

```json
{
  "schema": "Dactilo-backup@1",
  "schemaVersion": 1,
  "appVersion": "0.1.0",
  "exportedAt": "2026-12-15T12:00:00.000Z",
  "checksum": "sha256:<hex>",
  "data": {
    "settings": { "profileId": "local", "...": "..." },
    "progress": { "profileId": "local", "...": "..." },
    "sessions": [],
    "keystrokeEvents": [],
    "keyStats": [],
    "bigramStats": [],
    "wordStats": [],
    "contentTexts": [],
    "layouts": []
  }
}
```

### 6.7 Esquema de almacenamiento (IndexedDB/Dexie)

| Store | Clave primaria | Índices | Contenido |
|---|---|---|---|
| `sessions` | `id` | `by_startedAt`, `by_kind`, `by_contentId` | Resúmenes de sesión |
| `keystrokeEvents` | `id` | `by_sessionId`, `by_outcome`, `[sessionId+seq]` | Eventos crudos con retención |
| `keyStats` | `keyId` | — | Agregados por tecla/carácter |
| `bigramStats` | `bigram` | `by_dueDate` | Agregados + SRS |
| `wordStats` | `word` | `by_dueDate`, `by_lang` | Agregados + SRS |
| `contentTexts` | `id` | `by_language`, `by_topic`, `by_contentHash` | Textos importados/pegados/duplicados por el usuario (los built-in viven en el bundle JSON) |
| `settings` | `profileId` | — | Ajustes |
| `progress` | `profileId` | — | Progreso, racha, lecciones |
| `layouts` | `id` | — | Layouts físicos/lógicos (built-in + importados) |
| `backups` | `id` | `by_createdAt` | Backups previos a operaciones destructivas (máx. 3) |
| `meta` | `key` | — | `schemaVersion`, migraciones, seeds aplicados |

- `schemaVersion` global en `meta`; cada migración tiene test unitario.
- Retención: purgar `keystrokeEvents` > 90 días o > 200 sesiones (configurable), manteniendo agregados.

---

## 7. Requisitos no funcionales

### 7.1 Rendimiento

| ID | Requisito | Objetivo verificable |
|---|---|---|
| NFR-01 | Latencia pulsación→feedback visual | P95 < 50 ms |
| NFR-02 | Latencia pulsación→audio | P95 < 50 ms tras primer gesto |
| NFR-03 | Render de texto de práctica 10 000 caracteres | < 100 ms |
| NFR-04 | Dashboard con 500 sesiones simuladas | < 200 ms |
| NFR-05 | Bundle inicial JS gzip | Objetivo ≤ 250 KB gz; alarma 350 KB (ver ADR-001; contenido/packs lazy) |
| NFR-06 | FCP en escritorio (red rápida/caché) | < 1.5 s |
| NFR-07 | Sin bloqueo del hilo principal por pulsación | Sin re-render de biblioteca/dashboard durante tecleo; solo región de práctica |

### 7.2 Offline y PWA

- Service Worker precachea shell, fuentes, iconos, contenido semilla y sonidos synth; estrategia de actualización controlada.
- Tras primera carga completa, 100 % de flujos MVP sin red.
- `manifest.webmanifest` con iconos 192/512, nombre, colores, `display: standalone`, `start_url`.
- No requerir red para Alt codes, audio, estadísticas ni export/import.

### 7.3 Privacidad y seguridad

- Sin telemetría, analítica ni peticiones a terceros en runtime.
- Datos solo en IndexedDB del navegador; exportación manual.
- Renderizado de contenido importado como texto escapado; sin `innerHTML` de entradas del usuario; CSP estricta en build; sin `eval`.
- No incrustar secretos ni claves; sin backend.
- Adjuntar aviso de privacidad claro en onboarding: borrar datos del navegador borra el progreso si no se exportó backup.

### 7.4 Accesibilidad

- WCAG 2.2 AA en pantallas críticas (Onboarding, Práctica, Biblioteca, Dashboard, Ajustes).
- Contraste, foco visible, navegación completa por teclado, nombres accesibles, roles, `aria-live` con throttling.
- Estados no dependen solo del color; paletas de dedos para daltonismo.
- `prefers-reduced-motion`, zoom 200 %, fuentes escalables.
- Objetivo de pruebas: axe sin errores críticos/serios; smoke test con lector de pantalla (NVDA en Windows o VoiceOver).

### 7.5 Compatibilidad

- Desktop: últimas 2 versiones estables de Chrome y Edge (Windows objetivo principal), Firefox; Safari reciente como best-effort.
- APIs requeridas: `KeyboardEvent.code`, IndexedDB, Web Audio API, Service Worker, `beforeinput`/composition. Fallbacks documentados si falta audio o IndexedDB.
- `navigator.keyboard` es opcional y nunca bloqueante.

### 7.6 Mantenibilidad, calidad y i18n

- TypeScript estricto (`strict`, `noUncheckedIndexedAccess` si el stack lo permite), lint y formato automatizados.
- Separación de capas dominio/aplicación/infraestructura/UI (ver ADR).
- Strings de UI en archivos de recursos `es`/`en`; contenido y lógica de dominio separadas del framework.
- Cobertura de tests de dominio ≥ 90 %; cobertura global ≥ 75 % (ver ADR-001 §14); tests de componentes y E2E de flujos principales.
- Documentación viva: README, SPEC, ADR, guía de contenido (cómo agregar textos), changelog.
- Dependencias mínimas y actualizadas; sin librerías de UI pesadas innecesarias.

### 7.7 Licencias y propiedad

- Código: licencia a definir por el usuario (sugerida MIT).
- Contenido semilla: original del proyecto, CC-BY-4.0/CC0 con atribución.
- Sonidos synth: propios; packs externos solo con licencia compatible documentada.
- Fuente dislexia-amigable: solo si su licencia permite redistribución/self-host; si no, no incluirla por defecto.

---

## 8. Criterios de aceptación globales y plan de pruebas

### 8.1 Definition of Done (MVP)

1. Todos los FR marcados `M` implementados y sus AC verificados.
2. Offline 100 % funcional tras primera carga (flujos S1–S7).
3. Latencia P95 < 50 ms en equipo de referencia (Windows, Chrome/Edge, 8 vCPU/16 GB).
4. 0 errores críticos/serios de axe en pantallas críticas.
5. Roundtrip export/import sin pérdida.
6. Tests verdes en CI: unitarios, integración, E2E, a11y, build de producción.
7. Documentación (README, guía de contenido, SPEC/ADR actualizados).
8. Revisión de código aprobada por revisor y validación funcional del usuario en teclado ANSI US real.

### 8.2 Matriz de pruebas del motor (vectores obligatorios)

| # | Objetivo | Entrada | Política | Resultado esperado |
|---|---|---|---|---|
| T-01 | `pagina` | `p a g i a n` | strict | `TRANSPOSITION` par pos 4–5; 1 error event; no avanza; pide corregir |
| T-02 | `pagina` | `p a g i a n` | tolerant | `TRANSPOSITION` par pos 4–5; 1 error event; 2 pulsaciones incorrectas; avanza 2 |
| T-03 | `the` | `t e h` | strict | `TRANSPOSITION` par pos 1–2 |
| T-04 | `form` | `f r o m` | tolerant | `TRANSPOSITION` par pos 1–2 |
| T-05 | `código` | `c o d i g o` | strict | `DIACRITIC` en pos 1 (`o` vs `ó`), resto correcto |
| T-06 | `ñ` | `Alt+164` | strict | `CORRECT`, `producedBy=altcode`, sin errores de teclas intermedias |
| T-07 | `ñ` | `n` | strict | `DIACRITIC` |
| T-08 | `A` | `a` | strict | `CASE` |
| T-09 | `hola mundo` | `hola` + `.` (en el espacio) | tolerant | `SPACE` |
| T-10 | `aa` | `a a` | cualquier | 2 `CORRECT`; nunca `TRANSPOSITION` |
| T-11 | `casa` | `c a x Backspace s a` | tolerant | 1 `SUBSTITUTION`, 1 correction, 4/5 aciertos (80 %), texto final correcto |
| T-12 | `a` | `a` con `repeat=true` | strict | 1 solo evento |
| T-13 | `é` | dead key `´` + `e` (composición) | strict | 1 `CORRECT`, `producedBy=deadkey`; sin error por dead key |
| T-14 | `f` | `Shift` solo y luego `f` | strict | `Shift` no es error; `f` correcto |
| T-15 | `mañana` | `ma` + `Alt+164` + `ana` | strict | 6 `CORRECT`; `ñ` con `producedBy=altcode` |
| T-16 | `pagina` | `p a g i a x` | tolerant | `PENDING_SWAP` de pos 4 se resuelve como `SUBSTITUTION` (compromete `a` y avanza a pos 5); `x` se clasifica contra pos 5 (`SUBSTITUTION`); sin crash |
| T-17 | `abc` | pegar `abc` | cualquier | ignorado/bloqueado; no avanza ni puntúa |
| T-18 | `hola` | cambiar de pestaña a mitad | strict | pausa automática; sin tiempo activo durante ausencia |
| T-19 | `pagina` | `p a g i a` + `Backspace` | strict / tolerant | El `Backspace` cancela el pendiente sin `errorEvent`; `corrections=1`; cursor permanece en pos 4 |
| T-20 | `pagina` | `p a g i` + `a` + pausa/resume + `n` | tolerant | El pendiente sobrevive la pausa; al llegar `n` se confirma `TRANSPOSITION` del par pos 4–5 |

### 8.3 Categorías de prueba

| Tipo | Cobertura | Herramientas sugeridas |
|---|---|---|
| Unitarias dominio | Motor (T-01..T-20), métricas §5.2, SRS §5.7, normalización, fingerMap, validador de layouts, validador de contenido, import/export migraciones | Vitest (o test runner del framework) |
| Integración | Sesión completa con IndexedDB fake (`fake-indexeddb`), repositorios, transacciones de cierre de sesión, backup/restore, import markdown/JSON | Vitest + fake-indexeddb |
| Componentes | KeyboardDiagram (incluidas manos), keyboard-hands, TextTrack, Dashboard, TranslationPanel, Settings | Testing Library del framework |
| E2E | UC-01..UC-14, flujos S1–S7, modo offline, export/import, teclado + puntero | Playwright (Chromium, Firefox, WebKit) |
| Accesibilidad | axe en pantallas críticas, navegación por Tab, zoom, reduced motion | axe-core + Playwright |
| Rendimiento | Latencia input, dashboard con 500 sesiones, render 10k chars | Benchmark instrumentado + Lighthouse |
| Manual | Alt codes/dead keys/IME en Windows; sonidos en Chrome/Edge/Firefox; teclado físico ANSI US real | Checklist de QA |

### 8.4 Pruebas manuales específicas del usuario

1. Probar en su teclado ANSI US real: `Alt+164` → `ñ` en Chrome/Edge/Firefox; registrar si el navegador emite `input` o requiere fallback.
2. Probar `Alt+160/130/161/162/163/168/173` y alternativa con cero inicial.
3. Probar layout lógico `en-US` y confirmar que no hay teclas bloqueadas por el SO.
4. Probar con sesiones reales de 10–15 min y revisar legibilidad de dedos/teclas/colores.
5. Validar que la traducción al español le resulte útil y no distractor.

---

## 9. Riesgos, supuestos, dependencias y preguntas abiertas

### 9.1 Riesgos

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| Comportamiento de Alt codes difiere por navegador/SO | Media | Alto | Spike-01 temprano; aceptar carácter del SO; fallback por buffer numpad; tests manuales en Windows; guía visible |
| Complejidad del motor de transposiciones | Media | Medio | Máquina de estados explícita; vectores T-01..T-20; revisión de dominio; feature flag si hace falta |
| Latencia/audio bloqueado por autoplay | Media | Medio | Reanudar AudioContext en gesto; fallback visual; medir P95 |
| Layout físico 96 % varía entre fabricantes | Media | Medio | Layout como dato editable/versionado; foco en `code` no en posición visual; fácil ajustar JSON |
| Contenido/licencias | Baja | Alto | Contenido semilla original; metadatos de licencia; no copiar material con copyright; documentar atribuciones |
| Sobrecarga visual (teclado + manos + texto + traducción) | Media | Medio | Layout limpio, traducción oculta por defecto, opciones de manos, diseño responsive |
| Datos perdidos al borrar almacenamiento del navegador | Media | Medio | Aviso claro, export/import, backup antes de migraciones; opcional recordatorio de backup |
| Bundle pesado por Angular | Baja/Media | Bajo/Medio | Lazy loading de rutas/contenido, presupuestos de bundle, revisar en ADR |
| Fatiga por feedback sonoro | Baja | Bajo | Volumen moderado, toggles, pack suave por defecto |

### 9.2 Supuestos

- El usuario practica en Windows con teclado físico ANSI US y navegador basado en Chromium; Firefox se soporta como secundario.
- Node.js del entorno es 26.x (verificado); Angular CLI actual requiere Node ≥ 22.22.3; Vite actual requiere Node ≥ 20.19/22.12.
- El usuario acepta almacenamiento local IndexedDB; los datos no se sincronizan entre dispositivos en MVP.
- El proyecto vivirá fuera del repo laboral `clarisa-back-api`, en `C:\zdevelop\proyectos\dactilo`.
- El nombre "Dactilo" es provisional y puede cambiarse sin impacto funcional.

### 9.3 Dependencias

- Stack: ver `ADR-001-STACK.md`. Decisión: TypeScript estricto, Angular 22 standalone/signals/zoneless, IndexedDB con Dexie, `@angular/service-worker` para PWA, Web Audio API, Zod para validación de datos/contenido, Vitest/TestBed/Playwright/axe-core como herramientas de calidad.
- Fuentes self-host si se incluyen; sin CDN en runtime.
- Contenido semilla original; no depende de servicios de terceros.

### 9.4 Preguntas abiertas y valores por defecto propuestos

| # | Pregunta | Default propuesto |
|---|---|---|
| Q1 | Nombre definitivo del producto | Dactilo (provisional) |
| Q2 | ¿Confirmas stack recomendado en ADR (Angular 22) o prefieres la alternativa evaluada Svelte 5 + Vite? | Angular 22 standalone/signals/zoneless (ver ADR-001 §3) |
| Q3 | Layout lógico inicial | `en-US` + Alt codes |
| Q4 | ¿Incluir además configuración de layout español LatAm desde MVP? | No; preparado para v1.1 (MVP usa US/Alt codes) |
| Q5 | Política por defecto en lecciones/textos/test | `strict` / `tolerant` / `free` |
| Q6 | Traducción: párrafo actual bajo demanda | Sí; `pause` por defecto |
| Q7 | ¿Fuente tipo OpenDyslexic? | Opcional en v1.1 si la licencia permite self-host; default sistema |
| Q8 | Retención de eventos crudos | 90 días o 200 sesiones, configurable |
| Q9 | Sonido activado por defecto tras onboarding | Sí, volumen moderado; configurable |
| Q10 | ¿Backspace en lecciones `strict`? | Desactivado por defecto; configurable en ajustes |
| Q11 | ¿Práctica adaptativa con SRS en MVP? | Sí: selección por errorRate/transposición + scheduler SRS simplificado en MVP; paneles/ajustes finos en v1.1 |
| Q12 | ¿Test cronometrado en MVP? | Sí, básico (15/30/60/120 s) |
| Q13 | ¿Perfiles múltiples? | No en MVP; `profileId` reservado |

---

## 10. Roadmap, historias de usuario y Definition of Done

### 10.1 Fases

> **Nomenclatura única de fases (válida también para ADR-001 §16.3 y `TASKS.md`):** F1 se subdivide en **F1A** (dominio puro) y **F1B** (entrada + UI de práctica + sonido); F2 en **F2A** (persistencia/estadísticas), **F2B** (contenido/lecciones) y **F2C** (PWA/accesibilidad/pulido).

| Fase | Objetivo | Incluye |
|---|---|---|
| **F0 — Fundaciones** | Proyecto ejecutable, contratos, layout ANSI US, design tokens, CI | Scaffold Angular 22, lint/test/build, layout JSON + tests, tipos de dominio, i18n base, reglas de capa |
| **F1A — Dominio puro** | Motor, clasificador, métricas, SRS, drills | `TypingEngine`, `ErrorClassifier`, `MetricsEngine`, normalización, `LayoutProvider/fingerMap`, `DrillGenerator`, scheduler SRS; T-01..T-20 y property tests |
| **F1B — Núcleo de práctica (MVP core)** | Input + teclado + dedos + lección guiada + sonido | FR-01, FR-02, FR-03, FR-04.1–.2, FR-07, onboarding básico (FR-10 parcial), persistencia de sesión y resultados |
| **F2A — Persistencia y estadísticas** | Dexie, historial, dashboard, backup | FR-08, FR-09, cierre de sesión con `statsDelta`, export/import, migraciones |
| **F2B — Contenido y práctica completa (MVP)** | Biblioteca bilingüe + textos + cuentos + adaptativa + tests + drills ES | FR-04.3–.10, FR-05 (semilla), FR-06 (formulario/pegado/JSON), FR-10 completo (baseline técnico), drills español/Alt codes, test cronometrado, "practicar solo lo fallado" |
| **F2C — PWA, a11y y pulido (MVP)** | Offline + accesibilidad + ajustes | FR-11, FR-12, FR-13, temas/paletas, onboarding ≤ 3 min, axe/Lighthouse, validación con usuario |
| **F3 — v1.1** | Pulido y profundidad | SRS avanzado/analítica, import Markdown, packs de sonido importables, layouts lógicos LatAm/ES/US-Intl, fuente dislexia-amigable (si licencia), lección numpad, más textos/cuentos |
| **F4 — v2 (opcional)** | Expansión | Sincronización opcional cifrada, multiperfil, layouts físicos importables, estadísticas CSV, práctica del texto traducido, comunidad de contenido |

**MVP = F0 + F1A + F1B + F2A + F2B + F2C.**

### 10.2 Historias de usuario MVP (resumen)

| ID | Historia | Criterio de aceptación principal | Fase |
|---|---|---|---|
| US-01 | Como usuario completo el onboarding y confirmo mi teclado/layout | UC-01 | F1 |
| US-02 | Como usuario veo mi teclado ANSI US con la tecla siguiente, la pulsada y la errónea | FR-01 AC-01.1..01.6 | F1 |
| US-03 | Como usuario veo qué dedo y mano debo usar, alineados sobre el teclado (estilo TypingClub) | FR-02 AC-02.1..02.6 | F1 |
| US-04 | Como usuario practico la fila base en lecciones guiadas con bloqueo de errores | UC-02, FR-04.1 | F1 |
| US-05 | Como usuario recibo feedback sonoro y visual configurable y de baja latencia | FR-07 | F1 |
| US-06 | Como usuario detecto y corrijo mis transposiciones (`pagian`/`pagina`) con clasificación clara | FR-03, §5.3 | F1 |
| US-07 | Como usuario practico textos técnicos en inglés con traducción opcional al español y glosario | FR-05, UC-03 | F2 |
| US-08 | Como usuario practico español con ñ/tildes usando códigos Alt y veo la secuencia de teclas | FR-04.5, FR-03.7, UC-04 | F2 |
| US-09 | Como usuario practico cuentos y textos propios; puedo agregar/importar textos nuevos | FR-05, FR-06, UC-06 | F2 |
| US-10 | Como usuario veo mi progreso: WPM, precisión, consistencia, heatmap por tecla/dedo y errores | FR-08, UC-09 | F2 |
| US-11 | Como usuario exporto/importo mi progreso y contenido | FR-09, UC-10 | F2 |
| US-12 | Como usuario instalo la app y practico offline | FR-13, AC-13.1 | F2 |
| US-13 | Como usuario configuro accesibilidad (tema, fuente, paleta, movimiento, anuncios) | FR-12, FR-11, UC-13 | F2 |
| US-14 | Como usuario practico un drill adaptativo con mis bigramas/palabras de mayor error | FR-04.7–.8, UC-05 | F2 |
| US-15 | Como usuario realizo un test cronometrado | FR-04.6, UC-07 | F2 |

### 10.3 Definition of Done por historia

- Implementación en rama/worktree con PR pequeño y descripción clara.
- Tests unitarios/integración/E2E correspondientes añadidos y verdes.
- Criterios de aceptación de la historia demostrados (manual o automatizado).
- Sin errores críticos de accesibilidad en pantallas tocadas; estados no dependen solo de color.
- Revisión por par (arquitectura/dominio/UI/seguridad/a11y según aplique).
- Documentación actualizada (SPEC/ADR/README/guía de contenido si aplica).
- Build de producción y verificación offline cuando aplique.

---

## 11. Plan de desarrollo multiagente, modelos y validación

### 11.1 Roles

| Rol | Responsabilidad | Entregables |
|---|---|---|
| **Coordinador / integrador (agente principal)** | Mantener SPEC/ADR, resolver dudas, planificar tareas, revisar PRs, integrar, validar con el usuario | Decisiones, integración final, reportes |
| **Arquitecto de producto (subagente architect)** | SDD, casos de uso, reglas de negocio, contratos | Este documento y revisiones |
| **Arquitecto técnico (subagente general/architect)** | ADR de stack, arquitectura de módulos, spikes (Alt codes), presupuestos de rendimiento | ADR-001, spike de input |
| **Implementador dominio** | Motor de typing, clasificador, métricas, SRS, tests de vectores | Módulo dominio + tests |
| **Implementador datos** | Layouts, IndexedDB/Dexie, repositorios, export/import, migraciones | Capa datos + tests integración |
| **Implementador UI práctica** | Teclado SVG, manos, superficie de tecleo, feedback, sonido | Componentes/pantallas de práctica |
| **Implementador contenido/stats** | Biblioteca, traducción/glosario, import/export contenido, dashboard | Pantallas y servicios |
| **Revisor (subagente reviewer y revisores especializados)** | Revisión de código, seguridad, convenciones, tests, accesibilidad, arquitectura | Reportes de revisión |
| **QA/test (puede ser rol de subagente)** | Matriz de pruebas, E2E, axe, rendimiento, checklist manual | Suite y reporte |

### 11.2 Modelos y enrutamiento

- **DeepSeek V4.1 Flash / DeepSeek V4 Pro (OpenCode Go / Mistral):** razonamiento de producto y dominio, implementación de lógica compleja (motor de transposiciones, métricas, SRS), redacción de tests y documentación. Usado para el borrador del SDD.
- **GLM-5.3 (OpenCode Go / Mistral):** evaluación de stack/ADR, implementación de UI/componentes y revisión cruzada de arquitectura/frontend. Usado para el ADR técnico.
- **Revisores:** usar agentes revisores independientes (`reviewer`) para diffs; especializar según riesgo (seguridad, convenciones, tests, arquitectura) antes de mergear.
- **Reglas:** el coordinador mantiene la coherencia del SPEC; los subagentes no cambian contratos compartidos sin actualizar `contracts/` y avisar; cada PR incluye resumen de pruebas ejecutadas. El modelo concreto por tarea se elige según costo/calidad (DeepSeek para dominio, GLM para UI/revisión), evitando mezclar cambios no coordinados.

### 11.3 Flujo de trabajo

1. **Contratos primero:** tipos de dominio, interfaces de repositorio, esquemas de contenido/layout y contratos de eventos de input.
2. **Ramas/worktrees por alcance:** `feature/domain-engine`, `feature/keyboard-hands`, `feature/content-library`, `feature/stats-storage`, `feature/pwa-a11y`; PRs pequeños.
3. **Desarrollo en paralelo:** dominio y datos primero; UI puede avanzar con mocks tipados; contenido semilla en archivos JSON validados.
4. **Calidad continua:** CI corre lint, typecheck, unit, integración, E2E y axe; el coordinador revisa y mergea.
5. **Demos incrementales:** al final de cada fase, demo de los flujos S1–S7; el usuario prueba en su teclado real.
6. **Spikes tempranos:** Spike-01 Alt codes en Windows/Chrome/Edge/Firefox; Spike-02 latencia de audio; Spike-03 render de teclado/manos en 1280×720 y 1080p.
7. **Revisión de código:** checklist de seguridad (XSS en contenido importado, CSP), accesibilidad, rendimiento y pruebas.
8. **Documentación:** actualizar guía de cómo agregar textos; mantener changelog.

### 11.4 Validación con el usuario

- **Semana 1:** revisar este SPEC + ADR; confirmar nombre, stack, layout inicial y alcance MVP; ajustar prioridades.
- **Semana 2–3:** demo del prototipo de teclado/manos + lección guiada con baseline; feedback visual.
- **Semana 4:** probar captura de Alt codes y dead keys en su equipo Windows real; ajustar guía de secuencias.
- **Semana 5–6:** demo de textos técnicos bilingües con traducción/glosario; validar tono, nivel y utilidad.
- **Semana 7–8:** demo de estadísticas, adaptativa y export/import; sesión real de práctica; medir baseline vs semana 8 (OB-02/03/04).
- **Criterio de éxito MVP:** el usuario puede completar una rutina semanal de 15–20 min usando contenido en inglés y ve progreso concreto en transposiciones/precisión.

### 11.5 Cobertura de los requisitos solicitados por el usuario

| Solicitud del usuario | Dónde se cubre |
|---|---|
| Página/herramienta propia con posición de teclas y distribución del teclado (foto ANSI US) | FR-01, §6.2, §6.3 |
| Guía de dedo a pulsar estilo TypingClub | FR-02, UC-02 |
| Sonido (clicks, error, completado) y packs | FR-07, UC-11, ADR-001 §9 |
| Guardar progreso y avance | FR-08, FR-09, §6.7, UC-09/UC-10 |
| Cantidad de aciertos/estadísticas | FR-08, §5.2, UC-09 |
| Textos variados: técnicos de arquitectura para aprender, cuentos | FR-05, §12.1, UC-03/UC-06 |
| Traducción opcional al español | FR-05, UC-03, §6.5 |
| Inglés como práctica principal por falta de tildes en teclado | §0.3, FR-05, §12.1 |
| Español con Alt+164 y otros códigos Alt | FR-03.7, FR-04.5, §6.4, UC-04 |
| Práctica de dígitos/símbolos/numpad | FR-01.6, FR-04.1, FR-04.9 |
| Ir agregando textos diferentes | FR-06, UC-06, UC-14 |
| Detección de transposiciones (`pagian`/`pagina`) | FR-03, §5.3, T-01..T-04, UC-05 |
| Revisar lenguajes/stack y coordinar con subagentes/modelos | ADR-001, §11 |

---

## 12. Anexos

### 12.1 Catálogo semilla propuesto

#### Textos técnicos en inglés (con traducción ES, glosario y nivel)

| ID | Título (EN) | Tema | Nivel | Palabras aprox. | Tags |
|---|---|---|---|---|---|
| `arch-what-is-software-architecture` | What Software Architecture Really Is | architecture | beginner | 120 | fundamentos, diseño |
| `arch-separation-of-concerns` | Separation of Concerns | architecture | beginner | 110 | diseño, fundamentos |
| `arch-coupling-and-cohesion` | Coupling and Cohesion | architecture | beginner | 120 | diseño, modularidad |
| `arch-hexagonal-ports-adapters` | Hexagonal Architecture: Ports and Adapters | architecture | intermediate | 160 | hexagonal, puertos, adaptadores |
| `arch-solid-srp-ocp` | SOLID: Single Responsibility and Open/Closed | architecture | intermediate | 150 | solid, oop |
| `arch-solid-lsp-isp-dip` | SOLID: LSP, ISP, and Dependency Inversion | architecture | intermediate | 160 | solid, oop |
| `arch-rest-api-design` | Designing Predictable REST APIs | architecture | intermediate | 140 | api, http, rest |
| `arch-idempotency-retries` | Idempotency and Safe Retries | architecture | advanced | 150 | api, fiabilidad |
| `arch-transaction-boundaries` | Transaction Boundaries in Business Services | architecture | advanced | 150 | transacciones, datos |
| `arch-testing-pyramid` | The Testing Pyramid in Practice | architecture | intermediate | 140 | testing, calidad |
| `arch-caching-invalidation` | Caching and the Art of Invalidation | architecture | intermediate | 140 | rendimiento, cache |
| `arch-observability` | Logs, Metrics, and Traces | architecture | intermediate | 130 | observabilidad, operaciones |
| `arch-event-driven-tradeoffs` | Event-Driven Architecture and Its Trade-offs | architecture | advanced | 160 | eventos, mensajería |
| `arch-adr` | Architecture Decision Records | architecture | beginner | 100 | documentación, decisiones |
| `arch-technical-debt` | Technical Debt as a Design Decision | architecture | beginner | 120 | mantenibilidad |
| `arch-consistency-without-illusions` | Consistency Without Illusions | architecture | advanced | 150 | distributed, datos |

**Reglas de redacción semilla:** párrafos cortos (2–4 por texto), inglés claro sin jerga innecesaria, cada texto con 5–8 términos de glosario, traducción ES natural y alineada por segmento, sin copiar material con copyright. Total estimado: ~2 000 palabras de inglés + ~2 000 de español.

#### Cuentos (inglés + traducción ES)

| ID | Título | Nivel | Palabras aprox. | Origen |
|---|---|---|---|---|
| `story-the-clockmakers-apprentice` | The Clockmaker's Apprentice | beginner | 170 | Original Dactilo |
| `story-the-lighthouse-keeper` | The Lighthouse Keeper | beginner | 160 | Original Dactilo |
| `story-the-cartographers-last-map` | The Cartographer's Last Map | intermediate | 200 | Original Dactilo |
| `story-the-quiet-signal` | The Quiet Signal | intermediate | 180 | Original Dactilo |
| `story-a-room-full-of-clocks` | A Room Full of Clocks | beginner | 150 | Original Dactilo |
| `story-the-tortoise-and-the-hare` | The Tortoise and the Hare (adaptación) | beginner | 150 | Dominio público (adaptación original) |

#### Drills semilla

| ID | Título | Idioma | Objetivo | Política |
|---|---|---|---|---|
| `en-home-row` | Home Row: ASDF JKL; | en | Fila base, `F`/`J` anclas | strict |
| `en-top-row` | Top Row: QWERTY | en | Fila superior | strict |
| `en-bottom-row` | Bottom Row: ZXCVBNM | en | Fila inferior | strict |
| `en-numbers-symbols` | Numbers and Symbols | en | Números y símbolos con Shift | strict |
| `en-common-bigrams` | Common English Bigrams | en | `th, he, in, er, an, re...` | strict |
| `en-tech-vocabulary` | Technical Vocabulary | en | API, HTTP, idempotent, boundary, transaction, throughput, concurrency, observability | strict |
| `es-ene-basico` | Español: ñ y Ñ | es | ñ/Ñ con Alt codes/IME | strict |
| `es-acentos-basico` | Español: tildes | es | á é í ó ú | strict |
| `es-signos` | Español: ¿ ¡ ü | es | signos de apertura y diéresis | strict |
| `es-parejas` | Español: parejas que confunden | es | el/él, si/sí, mas/más, pagina/página, papa/papá | strict |
| `es-transposiciones` | Español: transposiciones frecuentes | es | `na`/`an`, `ia`/`ai`, `ue`/`eu` en palabras | strict |
| `es-alt-codes` | Español: secuencias Alt | es | práctica de códigos Alt completos | strict |

### 12.2 Glosario del proyecto

- **Alt code:** secuencia `Alt` + dígitos de numpad que el sistema operativo traduce a un carácter Unicode (p. ej. `Alt+164` = ñ).
- **Bigrama:** par de caracteres consecutivos; unidad de análisis y práctica adaptativa (p. ej. `na` en `pagina`).
- **Dead key:** tecla que no produce carácter por sí sola y espera una combinación (p. ej. tilde + vocal).
- **IME:** Input Method Editor; sistema de composición de texto para introducir caracteres (p. ej. ñ en ciertos layouts).
- **Layout físico:** disposición geométrica de las teclas reales (ANSI US 96 %).
- **Layout lógico:** mapa de teclas físicas + modificadores a caracteres producidos según el SO.
- **PWA:** Progressive Web App instalable/offline con Service Worker y manifiesto.
- **SRS:** Spaced Repetition System; repetición espaciada para priorizar repasos.
- **Transposición adyacente:** intercambio de dos caracteres contiguos (`pagina` → `pagian`).
- **WPM neto:** palabras por minuto calculadas con caracteres correctos finales / 5 / minutos activos.

### 12.3 Referencias de interfaz y datos

- Imagen de referencia del usuario (TypingClub): teclado con manos dibujadas, tecla `f` azul, texto "Escribe la tecla f con tu dedo índice izquierdo". Dactilo reproducirá ese lenguaje visual con SVG propio (no copiar assets de terceros).
- Layout de la imagen del usuario: ANSI US 96 % con numpad y flechas; el diagrama de Dactilo se ajustará a la geometría de `ansi-us-96.json`.

---

## 13. Registro de decisiones y cambios

| Fecha | Versión | Cambio | Autor |
|---|---|---|---|
| 2026-12-15 | 1.0 | Creación del SDD completo: requisitos, casos de uso, métricas, modelo de datos, NFR, roadmap y plan multiagente. Borrador de producto basado en análisis del agente arquitecto (DeepSeek V4.1 Flash) y coordinación del agente principal. | Coordinador + subagente architect |
| 2026-12-15 | 1.0 | Integrado `ADR-001-STACK.md` (TypeScript + Angular 22 + Dexie + Web Audio + Angular PWA); unificadas políticas strict/tolerant/free, PENDING_SWAP posicional sin timer, captura `beforeinput`/composición, métricas, cobertura y presupuesto de bundle. | Coordinador + subagente técnico |
