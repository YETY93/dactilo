# Dactilo — Avisos de licencia y atribución

## Código

El código fuente de Dactilo se distribuye bajo la licencia **MIT** (ver `LICENSE`).

## Contenido semilla

Los textos de `public/content/core-en.json` (16 textos técnicos de arquitectura de software y 6 cuentos) y los drills de `public/content/drills.json` son contenido original del proyecto Dactilo, publicado bajo **Creative Commons Attribution 4.0 International (CC-BY-4.0)**.

- Fuente: Original Dactilo.
- Autoría: Dactilo Project.
- Incluye una adaptación propia de la fábula de dominio público «La tortuga y la liebre»; el resto de cuentos son originales.
- Las traducciones al español de los textos son originales del proyecto.

Los textos creados o importados por el usuario son propiedad del usuario y no salen de su navegador salvo que él mismo exporte un respaldo.

## Sonidos

El paquete `synth` se genera en tiempo de ejecución con Web Audio API; no requiere archivos de audio externos ni licencias de terceros. Si en el futuro se añaden paquetes de sonido externos, deberán incluir su propio manifiesto con autor y licencia compatible (CC0/CC-BY) y su atribución correspondiente.

## Iconos PWA

Los iconos base de `public/icons/` fueron generados por el esquema `@angular/pwa` de Angular CLI para el manifiesto de la aplicación.

## Dependencias

Las dependencias de terceros (Angular, Dexie, Zod, RxJS, etc.) mantienen sus propias licencias; pueden consultarse en `dist/dactilo/3rdpartylicenses.txt` tras un build de producción.
