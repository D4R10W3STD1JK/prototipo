// Convierte una ruta (lista de nodos y tramos) en pasos que una persona puede
// seguir: "gire a su izquierda y siga 8 metros hasta los ascensores".
//
// Los giros se calculan respecto a hacia dónde mira la persona. En una
// pantalla fija eso es su orientación; al salir de un ascensor se supone que
// la persona sale de frente, en sentido contrario al que entró.

import { diferenciaRumbo, distancia, esVertical, rumbo, type Ruta } from './rutas.ts';
import type { Destino, IdReferencia, Nodo, TipoTramo } from './tipos.ts';

export type Giro =
  | 'recto'
  | 'ligeramente_izquierda'
  | 'ligeramente_derecha'
  | 'izquierda'
  | 'derecha'
  | 'atras';

export type Lado = 'izquierda' | 'derecha' | 'delante';

export type Paso =
  | {
      tipo: 'avanzar';
      /** Giro al empezar el paso. null si no se sabe hacia dónde mira la persona. */
      giro: Giro | null;
      metros: number;
      /** Tipo de suelo del paso: pasillo normal, rampa o con escalones. */
      via: 'pasillo' | 'rampa' | 'escalones';
      /** Punto de referencia al final del paso, si lo hay. */
      hasta: Referencia | null;
      nodoFinal: Nodo;
    }
  | {
      tipo: 'cambiar_planta';
      medio: 'ascensor' | 'escalera';
      nombre: string | null;
      plantaDestino: number;
      sube: boolean;
      nodoFinal: Nodo;
    }
  | {
      tipo: 'llegada';
      destino: Destino;
      /** Lado en que queda la puerta, o null si la ruta acaba sin entrar en una sala. */
      lado: Lado | null;
    }
  | {
      tipo: 'siguiente_pantalla';
      nodoFinal: Nodo;
      /** El paso anterior ya dice "hasta la siguiente pantalla". */
      yaNombrada: boolean;
    };

/** A qué se refiere "hasta ..." en un paso. */
export type Referencia =
  | { clase: 'punto'; id: IdReferencia }
  | { clase: 'destino'; destino: Destino }
  | { clase: 'pantalla' };

const UMBRAL_RECTO = 25;
const UMBRAL_LIGERO = 60;
const UMBRAL_ATRAS = 150;

export function clasificarGiro(grados: number): Giro {
  const a = Math.abs(grados);
  if (a < UMBRAL_RECTO) return 'recto';
  const izquierda = grados < 0;
  if (a < UMBRAL_LIGERO) return izquierda ? 'ligeramente_izquierda' : 'ligeramente_derecha';
  if (a <= UMBRAL_ATRAS) return izquierda ? 'izquierda' : 'derecha';
  return 'atras';
}

function lado(giro: Giro): Lado {
  if (giro === 'izquierda' || giro === 'ligeramente_izquierda') return 'izquierda';
  if (giro === 'derecha' || giro === 'ligeramente_derecha') return 'derecha';
  return 'delante';
}

const viaDe = (tipos: TipoTramo[]): 'pasillo' | 'rampa' | 'escalones' =>
  tipos.includes('escalones') ? 'escalones' : tipos.includes('rampa') ? 'rampa' : 'pasillo';

export interface OpcionesInstrucciones {
  /** Rumbo hacia el que mira la persona al empezar (orientación de la pantalla). */
  orientacionInicial: number | null;
  /** Destino final de la ruta completa; se usa para el paso de llegada. */
  destino: Destino;
  /** Destinos del hospital, para nombrar puntos intermedios que también lo son. */
  destinos: Destino[];
  /** Si la ruta termina en otra pantalla en lugar de en el destino. */
  terminaEnPantalla: boolean;
}

export function generarPasos(ruta: Ruta, opciones: OpcionesInstrucciones): Paso[] {
  const { nodos, tramos } = ruta;
  const pasos: Paso[] = [];
  const destinoPorNodo = new Map(opciones.destinos.map((d) => [d.nodo, d]));
  const referencia = (n: Nodo): Referencia | null => {
    const d = destinoPorNodo.get(n.id);
    if (d) return { clase: 'destino', destino: d };
    return n.referencia ? { clase: 'punto', id: n.referencia } : null;
  };

  // Hacia dónde mira la persona antes del tramo actual.
  let mirando: number | null = opciones.orientacionInicial;
  // La última puerta de la ruta no es un paso: se convierte en "la puerta está a su izquierda".
  const ultimo = tramos.length - 1;
  const acabaEnPuerta = !opciones.terminaEnPantalla && tramos[ultimo]?.tipo === 'puerta';
  const finHorizontal = acabaEnPuerta ? ultimo : tramos.length;

  let i = 0;
  while (i < finHorizontal) {
    const tramo = tramos[i]!;
    const desde = nodos[i]!;
    const hacia = nodos[i + 1]!;

    if (esVertical(tramo)) {
      const sube = hacia.planta > desde.planta;
      pasos.push({
        tipo: 'cambiar_planta',
        medio: tramo.tipo === 'ascensor' ? 'ascensor' : 'escalera',
        nombre: tramo.nombre ?? null,
        plantaDestino: hacia.planta,
        sube,
        nodoFinal: hacia,
      });
      // Del ascensor se sale de frente, al revés de como se entró. En la
      // escalera depende del trazado, así que no suponemos nada.
      const entrada = i > 0 ? rumbo(nodos[i - 1]!, desde) : null;
      mirando = tramo.tipo === 'ascensor' && entrada !== null ? (entrada + 180) % 360 : null;
      i++;
      continue;
    }

    // Agrupa tramos horizontales seguidos sin giro en un solo paso.
    const rumboInicial = rumbo(desde, hacia);
    const giro = mirando === null ? null : clasificarGiro(diferenciaRumbo(mirando, rumboInicial));
    let metros = 0;
    const tipos: TipoTramo[] = [];
    let j = i;
    let rumboActual = rumboInicial;
    while (j < finHorizontal) {
      const t = tramos[j]!;
      if (esVertical(t)) break;
      const r = rumbo(nodos[j]!, nodos[j + 1]!);
      if (j > i && Math.abs(diferenciaRumbo(rumboActual, r)) >= UMBRAL_RECTO) break;
      metros += distancia(nodos[j]!, nodos[j + 1]!);
      tipos.push(t.tipo);
      rumboActual = r;
      j++;
    }
    const final = nodos[j]!;
    pasos.push({
      tipo: 'avanzar',
      giro,
      metros,
      via: viaDe(tipos),
      hasta: referencia(final),
      nodoFinal: final,
    });
    mirando = rumboActual;
    i = j;
  }

  if (opciones.terminaEnPantalla) {
    // Si el último paso no tiene un punto de referencia, la referencia es la pantalla.
    const ultimoPaso = pasos[pasos.length - 1];
    let yaNombrada = false;
    if (ultimoPaso?.tipo === 'avanzar' && ultimoPaso.hasta === null) {
      ultimoPaso.hasta = { clase: 'pantalla' };
      yaNombrada = true;
    }
    pasos.push({ tipo: 'siguiente_pantalla', nodoFinal: nodos[nodos.length - 1]!, yaNombrada });
  } else {
    let ladoPuerta: Lado | null = null;
    if (acabaEnPuerta) {
      const r = rumbo(nodos[ultimo]!, nodos[ultimo + 1]!);
      ladoPuerta = mirando === null ? null : lado(clasificarGiro(diferenciaRumbo(mirando, r)));
    }
    pasos.push({ tipo: 'llegada', destino: opciones.destino, lado: ladoPuerta });
  }
  return pasos;
}

/** Número de giros que la persona tiene que hacer (los "recto" no cuentan). */
export function contarGiros(pasos: Paso[]): number {
  return pasos.filter((p) => p.tipo === 'avanzar' && p.giro !== null && p.giro !== 'recto').length;
}
