// Modelo de datos del mapa interior.
//
// Coordenadas en metros sobre el plano de cada planta: x crece hacia el este,
// y crece hacia el norte. Los rumbos se miden en grados desde el norte en
// sentido horario (0 = norte, 90 = este), como en una brújula.

export type IdNodo = string;
export type IdPantalla = string;
export type IdDestino = string;
export type Idioma = 'es' | 'va' | 'en';

/** Perfil de ruta elegido por el paciente (ver propuesta, "Perfiles de ruta"). */
export type Perfil = 'estandar' | 'accesible' | 'menor_esfuerzo' | 'visual';

export interface Nodo {
  id: IdNodo;
  planta: number;
  x: number;
  y: number;
  /** Punto de referencia visible en ese nodo, usado en textos y pictogramas. */
  referencia?: IdReferencia;
}

/**
 * Tipo de tramo. Las escaleras entre plantas y los escalones dentro de una
 * planta se distinguen porque el texto de la instrucción es distinto, pero
 * ambos quedan excluidos de la ruta accesible.
 */
export type TipoTramo = 'pasillo' | 'puerta' | 'rampa' | 'escalones' | 'escalera' | 'ascensor';

export interface Tramo {
  a: IdNodo;
  b: IdNodo;
  tipo: TipoTramo;
  /** Ancho libre de paso en metros. */
  ancho: number;
  /** Pendiente en tanto por uno (0.06 = 6 %). Solo en rampas. */
  pendiente?: number;
  /** Hay guía podotáctil en el suelo. */
  podotactil?: boolean;
  /** Hay asientos para descansar a lo largo del tramo. */
  asientos?: boolean;
  /** Puerta pesada o sin apertura automática. */
  puertaPesada?: boolean;
  /** Nombre visible del ascensor o la escalera ("A"), para los textos. */
  nombre?: string;
  /**
   * Coste equivalente en metros cuando no es la distancia en el plano:
   * ascensores (incluye la espera) y escaleras entre plantas.
   */
  longitud?: number;
}

export interface Pantalla {
  id: IdPantalla;
  nodo: IdNodo;
  /**
   * Rumbo hacia el que mira la persona cuando está de frente a la pantalla.
   * Con él se traducen los rumbos del plano a "izquierda / derecha".
   */
  orientacion: number;
}

export type TipoDestino = 'consulta' | 'servicio' | 'aseo' | 'cafeteria' | 'salida' | 'admision';

export interface Destino {
  id: IdDestino;
  nodo: IdNodo;
  tipo: TipoDestino;
  /** Código que se muestra y se dice en voz alta. Nunca la especialidad. */
  codigo: string;
  /** Si aparece en el menú de destinos para quien no se identifica. */
  publico: boolean;
}

/** Recinto dibujable (sala, pasillo, núcleo de comunicación). Rectángulo en metros. */
export interface Recinto {
  id: string;
  planta: number;
  tipo: 'pasillo' | 'sala' | 'nucleo' | 'aseo' | 'vestibulo';
  x: number;
  y: number;
  ancho: number;
  alto: number;
  /** Texto fijo (por ejemplo, la letra del ascensor). */
  etiqueta?: string;
  /** Destino que ocupa el recinto: su nombre se muestra traducido en el mapa. */
  destino?: IdDestino;
}

export type IdReferencia =
  | 'entrada'
  | 'admision'
  | 'ascensor'
  | 'escalera'
  | 'rampa'
  | 'cafeteria'
  | 'aseos'
  | 'sala_espera'
  | 'radiologia'
  | 'consulta';

export interface Hospital {
  nombre: string;
  plantas: number[];
  nodos: Nodo[];
  tramos: Tramo[];
  pantallas: Pantalla[];
  destinos: Destino[];
  recintos: Recinto[];
}
