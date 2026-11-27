// Qué pictograma acompaña a cada paso: una flecha y, si lo hay, el punto de
// referencia al que se dirige. Aquí solo se elige la clave; las imágenes
// (ARASAAC e ISO 7001) se asignan en la app de la pantalla.

import type { Paso } from './instrucciones.ts';
import type { IdReferencia, TipoDestino } from './tipos.ts';

export type Flecha =
  | 'recto'
  | 'ligeramente_izquierda'
  | 'ligeramente_derecha'
  | 'izquierda'
  | 'derecha'
  | 'atras'
  | 'subir'
  | 'bajar'
  | 'llegada';

export type ClavePictograma = IdReferencia | TipoDestino | 'escalones' | 'pantalla';

export interface Pictograma {
  flecha: Flecha;
  referencia: ClavePictograma | null;
}

export function pictogramaPaso(paso: Paso): Pictograma {
  switch (paso.tipo) {
    case 'avanzar': {
      const referencia: ClavePictograma | null =
        paso.via === 'rampa'
          ? 'rampa'
          : paso.via === 'escalones'
            ? 'escalones'
            : paso.hasta === null
              ? null
              : paso.hasta.clase === 'destino'
                ? paso.hasta.destino.tipo
                : paso.hasta.clase === 'pantalla'
                  ? 'pantalla'
                  : paso.hasta.id;
      return { flecha: paso.giro ?? 'recto', referencia };
    }
    case 'cambiar_planta':
      return { flecha: paso.sube ? 'subir' : 'bajar', referencia: paso.medio === 'ascensor' ? 'ascensor' : 'escalera' };
    case 'llegada':
      return { flecha: 'llegada', referencia: paso.destino.tipo };
    case 'siguiente_pantalla':
      return { flecha: 'llegada', referencia: 'pantalla' };
  }
}
