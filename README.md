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

- `pantalla/`: app de la pantalla de orientación (Vite + Preact), lienzo fijo de 1920×1080.
  - `PantallaRuta.tsx`: estado "Ruta" (destino, pasos con flecha y pictograma, mapa, botones).
  - `Mapa.tsx`: mapa "usted está aquí" orientado hacia donde mira la persona.
  - `iconos.tsx`: flechas y pictogramas provisionales (se sustituirán por ARASAAC).
  - `voz.ts`: narrador con la síntesis de voz del navegador.

## Uso

```sh
npm install
npm test          # tests del núcleo
npm run typecheck
npm run pantalla  # abre http://localhost:5173 con el índice de escenarios
```

En la pantalla, la tecla R repite la voz. Algunos navegadores no dejan hablar
hasta que se pulsa algo: en ese caso, pulsa "Repetir".

El código de `shared/` es TypeScript sin sintaxis que haya que compilar, así
que Node lo ejecuta directamente (`node archivo.ts`).
