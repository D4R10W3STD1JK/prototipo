// Motor de rutas: A* sobre el grafo de tramos, con un coste distinto por perfil.
//
// El estado de búsqueda es (nodo, nodo anterior) para poder penalizar los giros
// en el perfil visual: a una persona ciega le cuesta más un giro que unos metros.

import type { Hospital, IdNodo, Nodo, Perfil, Tramo } from './tipos.ts';

/** Ancho mínimo de paso para silla de ruedas, en metros. */
export const ANCHO_MINIMO_ACCESIBLE = 0.8;
/** Pendiente máxima admitida en la ruta accesible (8 %). */
export const PENDIENTE_MAXIMA_ACCESIBLE = 0.08;
/** Coste extra de cada giro en el perfil visual, en metros equivalentes. */
export const PENALIZACION_GIRO_VISUAL = 6;

export interface Ruta {
  nodos: Nodo[];
  /** tramos[i] une nodos[i] con nodos[i + 1]. */
  tramos: Tramo[];
  /** Distancia real a pie en metros (sin contar ascensores ni escaleras). */
  metros: number;
  coste: number;
}

interface Arista {
  hacia: IdNodo;
  tramo: Tramo;
}

export interface Grafo {
  nodos: Map<IdNodo, Nodo>;
  aristas: Map<IdNodo, Arista[]>;
}

export const esVertical = (t: Tramo): boolean => t.tipo === 'ascensor' || t.tipo === 'escalera';

/** Identificador estable de un tramo, para cerrarlo o abrirlo desde el servidor. */
export const idTramo = (t: Tramo): string => `${t.a}~${t.b}`;

export function crearGrafo(hospital: Hospital, cerrados: ReadonlySet<Tramo> = new Set()): Grafo {
  const nodos = new Map(hospital.nodos.map((n) => [n.id, n]));
  const aristas = new Map<IdNodo, Arista[]>();
  for (const n of hospital.nodos) aristas.set(n.id, []);
  for (const t of hospital.tramos) {
    if (cerrados.has(t)) continue;
    const desdeA = aristas.get(t.a);
    const desdeB = aristas.get(t.b);
    if (!desdeA || !desdeB) throw new Error(`Tramo ${t.a} → ${t.b} con un nodo inexistente`);
    desdeA.push({ hacia: t.b, tramo: t });
    desdeB.push({ hacia: t.a, tramo: t });
  }
  return { nodos, aristas };
}

export const distancia = (a: Nodo, b: Nodo): number => Math.hypot(b.x - a.x, b.y - a.y);

/** Rumbo de brújula de a hacia b, en grados [0, 360). */
export function rumbo(a: Nodo, b: Nodo): number {
  const grados = (Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI;
  return (grados + 360) % 360;
}

/** Diferencia de rumbo normalizada a (-180, 180]. Negativo = hacia la izquierda. */
export function diferenciaRumbo(desde: number, hacia: number): number {
  let d = (hacia - desde) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

export function longitudTramo(t: Tramo, a: Nodo, b: Nodo): number {
  return t.longitud ?? distancia(a, b);
}

/** ¿Puede usar este tramo una persona con este perfil? */
export function tramoPermitido(t: Tramo, perfil: Perfil): boolean {
  switch (perfil) {
    case 'accesible':
      return (
        t.tipo !== 'escalones' &&
        t.tipo !== 'escalera' &&
        t.ancho >= ANCHO_MINIMO_ACCESIBLE &&
        (t.pendiente ?? 0) <= PENDIENTE_MAXIMA_ACCESIBLE
      );
    case 'menor_esfuerzo':
      return t.tipo !== 'escalones' && t.tipo !== 'escalera';
    case 'estandar':
    case 'visual':
      return true;
  }
}

/** Coste de recorrer el tramo con este perfil, en metros equivalentes. */
export function costeTramo(t: Tramo, longitud: number, perfil: Perfil): number {
  const pendiente = t.pendiente ?? 0;
  switch (perfil) {
    case 'estandar':
      return longitud;
    case 'accesible':
      return longitud * (1 + pendiente * 5) + (t.puertaPesada ? 10 : 0);
    case 'menor_esfuerzo':
      return longitud * (1 + pendiente * 10) * (t.asientos ? 0.85 : 1) + (t.puertaPesada ? 10 : 0);
    case 'visual':
      return longitud * (t.podotactil ? 0.7 : 1) + (t.tipo === 'escalones' ? 10 : 0);
  }
}

/** Factor mínimo coste/distancia de cada perfil, para que la heurística no sobrestime. */
const FACTOR_MINIMO: Record<Perfil, number> = {
  estandar: 1,
  accesible: 1,
  menor_esfuerzo: 0.85,
  visual: 0.7,
};

/** Un giro es cualquier cambio de rumbo de más de 25° entre dos tramos horizontales. */
const UMBRAL_GIRO = 25;

class ColaPrioridad<T> {
  private datos: { prioridad: number; valor: T }[] = [];
  get vacia(): boolean {
    return this.datos.length === 0;
  }
  insertar(valor: T, prioridad: number): void {
    const d = this.datos;
    d.push({ prioridad, valor });
    let i = d.length - 1;
    while (i > 0) {
      const padre = (i - 1) >> 1;
      if (d[padre]!.prioridad <= d[i]!.prioridad) break;
      [d[padre], d[i]] = [d[i]!, d[padre]!];
      i = padre;
    }
  }
  extraer(): T {
    const d = this.datos;
    const cima = d[0]!;
    const ultimo = d.pop()!;
    if (d.length > 0) {
      d[0] = ultimo;
      let i = 0;
      for (;;) {
        const izq = 2 * i + 1;
        const der = izq + 1;
        let menor = i;
        if (izq < d.length && d[izq]!.prioridad < d[menor]!.prioridad) menor = izq;
        if (der < d.length && d[der]!.prioridad < d[menor]!.prioridad) menor = der;
        if (menor === i) break;
        [d[menor], d[i]] = [d[i]!, d[menor]!];
        i = menor;
      }
    }
    return cima.valor;
  }
}

interface Estado {
  nodo: IdNodo;
  anterior: IdNodo | null;
}

const clave = (e: Estado): string => `${e.nodo}|${e.anterior ?? ''}`;

/**
 * Calcula la mejor ruta entre dos nodos para un perfil, o null si no existe
 * (por ejemplo, destino solo accesible por escaleras con el perfil accesible).
 */
export function calcularRuta(grafo: Grafo, origen: IdNodo, destino: IdNodo, perfil: Perfil): Ruta | null {
  const nodoOrigen = grafo.nodos.get(origen);
  const nodoDestino = grafo.nodos.get(destino);
  if (!nodoOrigen) throw new Error(`Nodo de origen desconocido: ${origen}`);
  if (!nodoDestino) throw new Error(`Nodo de destino desconocido: ${destino}`);

  const heuristica = (n: Nodo): number => distancia(n, nodoDestino) * FACTOR_MINIMO[perfil];
  const inicio: Estado = { nodo: origen, anterior: null };
  const costes = new Map<string, number>([[clave(inicio), 0]]);
  const procedencia = new Map<string, { estado: Estado; tramo: Tramo } | null>([[clave(inicio), null]]);
  const cola = new ColaPrioridad<Estado>();
  cola.insertar(inicio, heuristica(nodoOrigen));
  const cerrados = new Set<string>();

  while (!cola.vacia) {
    const actual = cola.extraer();
    const k = clave(actual);
    if (cerrados.has(k)) continue;
    cerrados.add(k);

    if (actual.nodo === destino) return reconstruir(grafo, procedencia, actual, costes.get(k)!);

    const nodoActual = grafo.nodos.get(actual.nodo)!;
    const tramoLlegada = procedencia.get(k)?.tramo;
    for (const { hacia, tramo } of grafo.aristas.get(actual.nodo) ?? []) {
      if (hacia === actual.anterior) continue;
      if (!tramoPermitido(tramo, perfil)) continue;
      const nodoHacia = grafo.nodos.get(hacia)!;
      let paso = costeTramo(tramo, longitudTramo(tramo, nodoActual, nodoHacia), perfil);

      if (perfil === 'visual' && tramoLlegada && actual.anterior && !esVertical(tramo) && !esVertical(tramoLlegada)) {
        const previo = grafo.nodos.get(actual.anterior)!;
        const giro = Math.abs(diferenciaRumbo(rumbo(previo, nodoActual), rumbo(nodoActual, nodoHacia)));
        if (giro > UMBRAL_GIRO) paso += PENALIZACION_GIRO_VISUAL;
      }

      const siguiente: Estado = { nodo: hacia, anterior: actual.nodo };
      const ks = clave(siguiente);
      const nuevo = costes.get(k)! + paso;
      if (nuevo < (costes.get(ks) ?? Infinity)) {
        costes.set(ks, nuevo);
        procedencia.set(ks, { estado: actual, tramo });
        cola.insertar(siguiente, nuevo + heuristica(nodoHacia));
      }
    }
  }
  return null;
}

function reconstruir(
  grafo: Grafo,
  procedencia: Map<string, { estado: Estado; tramo: Tramo } | null>,
  final: Estado,
  coste: number,
): Ruta {
  const nodos: Nodo[] = [];
  const tramos: Tramo[] = [];
  let estado: Estado | undefined = final;
  while (estado) {
    nodos.unshift(grafo.nodos.get(estado.nodo)!);
    const previo = procedencia.get(clave(estado));
    if (previo) tramos.unshift(previo.tramo);
    estado = previo?.estado;
  }
  let metros = 0;
  tramos.forEach((t, i) => {
    if (!esVertical(t)) metros += distancia(nodos[i]!, nodos[i + 1]!);
  });
  return { nodos, tramos, metros, coste };
}
