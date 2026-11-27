// Decide qué tramo da cada pantalla: hasta el destino o hasta la siguiente
// pantalla de la ruta (ver propuesta, "¿A la siguiente pantalla o al destino?").
//
// Regla: se guía directamente al destino cuando desde aquí no queda ninguna
// otra pantalla en la ruta, o cuando lo que falta es sencillo: como máximo dos
// giros y sin cambiar de planta. En otro caso se guía hasta una pantalla de la
// ruta: la más lejana a la que se llega con un tramo sencillo, para no obligar
// a parar en una pantalla a mitad de un pasillo recto; si ninguna lo es, la
// primera (por ejemplo, la que hay al salir del ascensor).

import { contarGiros, generarPasos, type Paso } from './instrucciones.ts';
import {
  calcularRuta,
  costeTramo,
  crearGrafo,
  distancia,
  esVertical,
  longitudTramo,
  type Grafo,
  type Ruta,
} from './rutas.ts';
import type { Destino, Hospital, IdDestino, IdPantalla, Pantalla, Perfil, Tramo } from './tipos.ts';

export const GIROS_MAXIMOS_TRAMO_SENCILLO = 2;

export interface Guia {
  pantalla: Pantalla;
  destino: Destino;
  perfil: Perfil;
  /** Ruta completa desde esta pantalla hasta el destino. */
  rutaCompleta: Ruta;
  /** Hasta dónde guía esta pantalla. */
  hasta: { tipo: 'destino' } | { tipo: 'pantalla'; pantalla: Pantalla };
  /** Ruta del tramo que da esta pantalla (igual a la completa si va al destino). */
  rutaTramo: Ruta;
  pasos: Paso[];
}

export type ResultadoGuia =
  | { ok: true; guia: Guia }
  | { ok: false; motivo: 'sin_ruta' | 'pantalla_desconocida' | 'destino_desconocido' };

export class Planificador {
  private readonly hospital: Hospital;
  private grafo: Grafo;
  private tramosCerrados = new Set<Tramo>();

  constructor(hospital: Hospital) {
    this.hospital = hospital;
    this.grafo = crearGrafo(hospital);
  }

  /** Cierra un tramo (ascensor averiado, obras) y recalcula el grafo. */
  cerrarTramo(tramo: Tramo): void {
    this.tramosCerrados.add(tramo);
    this.grafo = crearGrafo(this.hospital, this.tramosCerrados);
  }

  abrirTramo(tramo: Tramo): void {
    this.tramosCerrados.delete(tramo);
    this.grafo = crearGrafo(this.hospital, this.tramosCerrados);
  }

  get cerrados(): ReadonlySet<Tramo> {
    return this.tramosCerrados;
  }

  guiar(idPantalla: IdPantalla, idDestino: IdDestino, perfil: Perfil): ResultadoGuia {
    const pantalla = this.hospital.pantallas.find((p) => p.id === idPantalla);
    if (!pantalla) return { ok: false, motivo: 'pantalla_desconocida' };
    const destino = this.hospital.destinos.find((d) => d.id === idDestino);
    if (!destino) return { ok: false, motivo: 'destino_desconocido' };

    const rutaCompleta = calcularRuta(this.grafo, pantalla.nodo, destino.nodo, perfil);
    if (!rutaCompleta) return { ok: false, motivo: 'sin_ruta' };

    const opciones = {
      orientacionInicial: pantalla.orientacion,
      destino,
      destinos: this.hospital.destinos,
    };
    const pasosCompletos = generarPasos(rutaCompleta, { ...opciones, terminaEnPantalla: false });
    const candidatas = this.pantallasEnRuta(rutaCompleta, pantalla);

    if (candidatas.length === 0 || this.esSencillo(rutaCompleta, pasosCompletos)) {
      return {
        ok: true,
        guia: {
          pantalla,
          destino,
          perfil,
          rutaCompleta,
          hasta: { tipo: 'destino' },
          rutaTramo: rutaCompleta,
          pasos: pasosCompletos,
        },
      };
    }

    let elegida = candidatas[0]!;
    for (const c of candidatas) {
      const trozo = cortarRuta(rutaCompleta, c.indice, perfil);
      const pasos = generarPasos(trozo, { ...opciones, terminaEnPantalla: true });
      if (this.esSencillo(trozo, pasos)) elegida = c;
      else break;
    }
    const siguiente = elegida;
    const rutaTramo = cortarRuta(rutaCompleta, siguiente.indice, perfil);
    return {
      ok: true,
      guia: {
        pantalla,
        destino,
        perfil,
        rutaCompleta,
        hasta: { tipo: 'pantalla', pantalla: siguiente.pantalla },
        rutaTramo,
        pasos: generarPasos(rutaTramo, { ...opciones, terminaEnPantalla: true }),
      },
    };
  }

  /** Tramo sin cambio de planta y con como mucho dos giros. */
  private esSencillo(ruta: Ruta, pasos: Paso[]): boolean {
    return !ruta.tramos.some(esVertical) && contarGiros(pasos) <= GIROS_MAXIMOS_TRAMO_SENCILLO;
  }

  /** Pantallas que hay en la ruta después de la actual y antes del destino, en orden. */
  private pantallasEnRuta(ruta: Ruta, actual: Pantalla): { pantalla: Pantalla; indice: number }[] {
    const porNodo = new Map(this.hospital.pantallas.map((p) => [p.nodo, p]));
    const resultado: { pantalla: Pantalla; indice: number }[] = [];
    for (let i = 1; i < ruta.nodos.length - 1; i++) {
      const p = porNodo.get(ruta.nodos[i]!.id);
      if (p && p.id !== actual.id) resultado.push({ pantalla: p, indice: i });
    }
    return resultado;
  }
}

function cortarRuta(ruta: Ruta, hastaIndice: number, perfil: Perfil): Ruta {
  const nodos = ruta.nodos.slice(0, hastaIndice + 1);
  const tramos = ruta.tramos.slice(0, hastaIndice);
  let metros = 0;
  let coste = 0;
  tramos.forEach((t, i) => {
    const a = nodos[i]!;
    const b = nodos[i + 1]!;
    if (!esVertical(t)) metros += distancia(a, b);
    coste += costeTramo(t, longitudTramo(t, a, b), perfil);
  });
  return { nodos, tramos, metros, coste };
}
