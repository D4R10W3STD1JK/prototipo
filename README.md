# Prototipo de orientación accesible en hospitales

Prototipo del sistema de pantallas de orientación (canal principal) y de la app
móvil (complemento) propuestos para el Hospital de Castellón. El hospital de
este prototipo es ficticio.

## Estructura

- `shared/`: núcleo común a pantallas, móvil y servidor.
  - `hospital-ficticio.ts`: plano de 2 plantas, grafo de rutas, 4 pantallas y 17 destinos.
  - `rutas.ts`: cálculo de rutas (A*) con los perfiles estándar, accesible, menor esfuerzo y visual.
  - `instrucciones.ts`: pasa una ruta a pasos ("gire a su izquierda…") según hacia dónde mira la pantalla.
  - `planificador.ts`: decide si cada pantalla guía hasta el destino o hasta otra pantalla.
  - `textos.ts`: textos en castellano, valenciano e inglés, en lectura fácil.
  - `pictogramas.ts`: flecha y pictograma de cada paso.
  - `validar.ts`: comprobaciones de los datos de un hospital.

- `server/`: servidor del prototipo (Node, sin dependencias): API y eventos en directo
  (SSE) sobre el almacén en memoria de `shared/almacen.ts` (pacientes de prueba,
  cambios de consulta, avisos de ayuda y tramos cerrados).
- `pantalla/`: app de la pantalla de orientación (Vite + Preact), lienzo fijo de 1920×1080.
  - `Kiosco.tsx`: máquina de estados (reposo, tarjeta SIP, cambio de consulta, ruta, ayuda, avisos).
  - `Estados.tsx`: pantallas de reposo, buscar un lugar, cambio de consulta, ayuda y avisos.
  - `Panel.tsx`: panel de simulación y consola del personal.
  - `Plano.tsx`: plano completo para presentaciones.
  - `Demo.tsx`: demo automática con guion y subtítulos (`?vista=demo`).
  - `modelo/`: modelo 3D interactivo del quiosco con Three.js (`?vista=modelo`), a escala
    real y sin servidor. La pantalla es la app real y se puede tocar; las teclas de la
    repisa, el volumen y la seta de ayuda se pulsan con un clic, y la tarjeta SIP se ve
    entrar en el lector (y salir cuando la pantalla vuelve al reposo). Persona en silla
    de ruedas y de pie, cotas y etiquetas.
  - `PantallaRuta.tsx`: estado "Ruta" (destino, pasos con flecha y pictograma, mapa, botones).
  - `Mapa.tsx`: mapa "usted está aquí" orientado hacia donde mira la persona.
  - `iconos.tsx`: flechas y pictogramas provisionales (se sustituirán por ARASAAC).
  - `voz.ts`: narrador con la síntesis de voz del navegador.

## Uso

```sh
npm install
npm test          # tests del núcleo
npm run typecheck
npm run servidor  # API en http://localhost:3001 (otra terminal)
npm run pantalla  # http://localhost:5173: índice con panel, pantallas y plano
```

### Demo que se reproduce sola (para presentar)

`npm run pantalla` y abre http://localhost:5173/?vista=demo. No necesita el servidor:
usa la misma lógica en memoria dentro del navegador. 12 pasos (unos 2 minutos) con
subtítulos para el público y un registro de «lo que pasa por detrás»:
tarjeta SIP en tres pantallas, cambio de consulta mientras sube en el ascensor,
petición de ayuda y respuesta del personal, ascensor averiado y otro paciente en
valenciano. Botones: reproducir/pausa, siguiente paso, reiniciar y quitar la voz.

**Voz:** la pantalla usa la síntesis de voz del navegador. En Windows y macOS las voces
vienen con el sistema. En Linux hace falta `speech-dispatcher` y un motor de voz
(por ejemplo, `sudo pacman -S speech-dispatcher espeak-ng`) y reiniciar el navegador; sin
ellos no suena nada y no hay ningún error. La demo avisa si el navegador no tiene voces.

### Demo manual

1. Abre el panel (`?vista=panel`) y, desde él, una o varias pantallas.
2. En el panel, «Leer tarjeta» en P0-01 para el paciente `10000001` (silla de ruedas).
   O teclea `10000001` + Intro en la ventana de la pantalla.
3. Cambia su consulta en el panel mientras la pantalla muestra la ruta: aparece
   «Su consulta ha cambiado».
4. Pulsa «Necesito ayuda» (o H) en la pantalla: el aviso llega al panel; «Voy» y
   «Resuelto» se reflejan en la pantalla.
5. Marca «Ascensor A averiado» y vuelve a leer la tarjeta: no hay camino sin escaleras.

Teclado de la pantalla (simula las 6 teclas con relieve y el lector): dígitos + Intro =
tarjeta SIP · R repetir · I idioma · Intro aceptar (cancelar la ayuda) · + − volumen · H ayuda ·
Esc retirar la tarjeta. Algunos navegadores no dejan hablar hasta que se pulsa algo:
en ese caso, pulsa «Repetir».

El código de `shared/` es TypeScript sin sintaxis que haya que compilar, así
que Node lo ejecuta directamente (`node archivo.ts`).
