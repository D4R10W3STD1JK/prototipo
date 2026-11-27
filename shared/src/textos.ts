// Textos de las instrucciones en castellano, valenciano e inglés.
//
// Criterios de lectura fácil: frases cortas, una acción por frase, sin siglas,
// tratamiento de usted. El texto en pantalla y el de voz son el mismo salvo
// que en voz, con el perfil visual, se añade la distancia en pasos.
//
// Nunca se nombra la especialidad: solo el código de la consulta.

import type { Giro, Lado, Paso, Referencia } from './instrucciones.ts';
import type { Destino, Idioma, IdReferencia, TipoDestino } from './tipos.ts';

/** Longitud media de un paso al caminar, para pasar metros a pasos. */
const METROS_POR_PASO = 0.7;

interface Diccionario {
  /** "unos 25 metros" */
  metros: (m: number, aprox: boolean) => string;
  pasos: (p: number) => string;
  /** Frase de giro que precede a la acción. Vacía para "recto" o desconocido. */
  giro: Record<Giro, string>;
  /** Avanzar recto sin giro previo: "Siga recto {dist} {hasta}." */
  seguirRecto: (dist: string, hasta: string) => string;
  /** Avanzar tras un giro o sin orientación conocida. */
  seguir: (dist: string, hasta: string) => string;
  rampa: (dist: string, hasta: string) => string;
  escalones: (dist: string, hasta: string) => string;
  /** "hasta los ascensores" */
  hastaPunto: Record<IdReferencia, string>;
  hastaDestino: (d: Destino) => string;
  ascensor: (nombre: string | null, planta: string) => string;
  escalera: (sube: boolean, planta: string) => string;
  planta: (n: number) => string;
  /** "Ha llegado a la consulta 1.03." */
  llegada: (d: Destino) => string;
  puerta: Record<Lado, string>;
  hastaPantalla: string;
  /** Al llegar a la siguiente pantalla; `yaNombrada` si el paso anterior ya la mencionó. */
  siguientePantalla: (yaNombrada: boolean) => string;
}

const conCodigo = (plantilla: Partial<Record<TipoDestino, string>>, otro: (d: Destino) => string) => (d: Destino) =>
  plantilla[d.tipo]?.replace('{c}', d.codigo) ?? otro(d);

const es: Diccionario = {
  metros: (m, aprox) => (aprox ? `unos ${m} metros` : `${m} metros`),
  pasos: (p) => `unos ${p} pasos`,
  giro: {
    recto: '',
    ligeramente_izquierda: 'Gire un poco a su izquierda.',
    ligeramente_derecha: 'Gire un poco a su derecha.',
    izquierda: 'Gire a su izquierda.',
    derecha: 'Gire a su derecha.',
    atras: 'Dé la vuelta.',
  },
  seguirRecto: (dist, hasta) => `Siga recto ${dist} ${hasta}.`,
  seguir: (dist, hasta) => `Siga ${dist} ${hasta}.`,
  rampa: (dist, hasta) => `Siga por la rampa ${dist} ${hasta}.`,
  escalones: (dist, hasta) => `Cuidado: hay escalones. Siga ${dist} ${hasta}.`,
  hastaPunto: {
    entrada: 'hasta la entrada',
    admision: 'hasta admisión',
    ascensor: 'hasta los ascensores',
    escalera: 'hasta la escalera',
    rampa: 'hasta la rampa',
    cafeteria: 'hasta la cafetería',
    aseos: 'hasta los aseos',
    sala_espera: 'hasta la sala de espera',
    radiologia: 'hasta la zona de radiología',
    consulta: 'hasta la consulta',
  },
  hastaDestino: conCodigo(
    {
      consulta: 'hasta la consulta {c}',
      cafeteria: 'hasta la cafetería',
      aseo: 'hasta los aseos',
      salida: 'hasta la salida',
      admision: 'hasta admisión',
    },
    (d) => `hasta ${d.codigo}`,
  ),
  ascensor: (nombre, planta) => `Tome el ascensor${nombre ? ` ${nombre}` : ''}. Vaya a ${planta}.`,
  escalera: (sube, planta) => `${sube ? 'Suba' : 'Baje'} por la escalera hasta ${planta}.`,
  planta: (n) => (n === 0 ? 'la planta baja' : `la planta ${n}`),
  llegada: conCodigo(
    {
      consulta: 'Ha llegado a la consulta {c}.',
      cafeteria: 'Ha llegado a la cafetería.',
      aseo: 'Ha llegado a los aseos.',
      salida: 'Ha llegado a la salida.',
      admision: 'Ha llegado a admisión.',
    },
    (d) => `Ha llegado a ${d.codigo}.`,
  ),
  puerta: {
    izquierda: 'La puerta está a su izquierda.',
    derecha: 'La puerta está a su derecha.',
    delante: 'La puerta está delante de usted.',
  },
  hastaPantalla: 'hasta la siguiente pantalla',
  siguientePantalla: (ya) =>
    ya ? 'Allí, introduzca su tarjeta SIP para seguir.' : 'Allí hay otra pantalla. Introduzca su tarjeta SIP para seguir.',
};

const va: Diccionario = {
  metros: (m, aprox) => (aprox ? `uns ${m} metres` : `${m} metres`),
  pasos: (p) => `uns ${p} passos`,
  giro: {
    recto: '',
    ligeramente_izquierda: 'Gire una mica a la seua esquerra.',
    ligeramente_derecha: 'Gire una mica a la seua dreta.',
    izquierda: 'Gire a la seua esquerra.',
    derecha: 'Gire a la seua dreta.',
    atras: 'Faça mitja volta.',
  },
  seguirRecto: (dist, hasta) => `Continue recte ${dist} ${hasta}.`,
  seguir: (dist, hasta) => `Continue ${dist} ${hasta}.`,
  rampa: (dist, hasta) => `Continue per la rampa ${dist} ${hasta}.`,
  escalones: (dist, hasta) => `Compte: hi ha escalons. Continue ${dist} ${hasta}.`,
  hastaPunto: {
    entrada: "fins a l'entrada",
    admision: 'fins a admissió',
    ascensor: 'fins als ascensors',
    escalera: "fins a l'escala",
    rampa: 'fins a la rampa',
    cafeteria: 'fins a la cafeteria',
    aseos: 'fins als lavabos',
    sala_espera: "fins a la sala d'espera",
    radiologia: 'fins a la zona de radiologia',
    consulta: 'fins a la consulta',
  },
  hastaDestino: conCodigo(
    {
      consulta: 'fins a la consulta {c}',
      cafeteria: 'fins a la cafeteria',
      aseo: 'fins als lavabos',
      salida: "fins a l'eixida",
      admision: 'fins a admissió',
    },
    (d) => `fins a ${d.codigo}`,
  ),
  ascensor: (nombre, planta) => `Agafe l'ascensor${nombre ? ` ${nombre}` : ''}. Vaja a ${planta}.`,
  escalera: (sube, planta) => `${sube ? 'Puge' : 'Baixe'} per l'escala fins a ${planta}.`,
  planta: (n) => (n === 0 ? 'la planta baixa' : `la planta ${n}`),
  llegada: conCodigo(
    {
      consulta: 'Ha arribat a la consulta {c}.',
      cafeteria: 'Ha arribat a la cafeteria.',
      aseo: 'Ha arribat als lavabos.',
      salida: "Ha arribat a l'eixida.",
      admision: 'Ha arribat a admissió.',
    },
    (d) => `Ha arribat a ${d.codigo}.`,
  ),
  puerta: {
    izquierda: 'La porta està a la seua esquerra.',
    derecha: 'La porta està a la seua dreta.',
    delante: 'La porta està davant de vosté.',
  },
  hastaPantalla: 'fins a la pantalla següent',
  siguientePantalla: (ya) =>
    ya
      ? 'Allí, introduïsca la seua targeta SIP per a continuar.'
      : 'Allí hi ha una altra pantalla. Introduïsca la seua targeta SIP per a continuar.',
};

const en: Diccionario = {
  metros: (m, aprox) => (aprox ? `about ${m} metres` : `${m} metres`),
  pasos: (p) => `about ${p} steps`,
  giro: {
    recto: '',
    ligeramente_izquierda: 'Bear left.',
    ligeramente_derecha: 'Bear right.',
    izquierda: 'Turn left.',
    derecha: 'Turn right.',
    atras: 'Turn around.',
  },
  seguirRecto: (dist, hasta) => `Go straight ahead ${dist} ${hasta}.`,
  seguir: (dist, hasta) => `Continue ${dist} ${hasta}.`,
  rampa: (dist, hasta) => `Take the ramp ${dist} ${hasta}.`,
  escalones: (dist, hasta) => `Careful: there are steps. Continue ${dist} ${hasta}.`,
  hastaPunto: {
    entrada: 'to the entrance',
    admision: 'to admissions',
    ascensor: 'to the lifts',
    escalera: 'to the stairs',
    rampa: 'to the ramp',
    cafeteria: 'to the cafeteria',
    aseos: 'to the toilets',
    sala_espera: 'to the waiting room',
    radiologia: 'to the radiology area',
    consulta: 'to the consulting room',
  },
  hastaDestino: conCodigo(
    {
      consulta: 'to room {c}',
      cafeteria: 'to the cafeteria',
      aseo: 'to the toilets',
      salida: 'to the exit',
      admision: 'to admissions',
    },
    (d) => `to ${d.codigo}`,
  ),
  ascensor: (nombre, planta) => `Take lift${nombre ? ` ${nombre}` : ''}. Go to ${planta}.`,
  escalera: (sube, planta) => `Go ${sube ? 'up' : 'down'} the stairs to ${planta}.`,
  planta: (n) => (n === 0 ? 'the ground floor' : `floor ${n}`),
  llegada: conCodigo(
    {
      consulta: 'You have arrived at room {c}.',
      cafeteria: 'You have arrived at the cafeteria.',
      aseo: 'You have arrived at the toilets.',
      salida: 'You have arrived at the exit.',
      admision: 'You have arrived at admissions.',
    },
    (d) => `You have arrived at ${d.codigo}.`,
  ),
  puerta: {
    izquierda: 'The door is on your left.',
    derecha: 'The door is on your right.',
    delante: 'The door is in front of you.',
  },
  hastaPantalla: 'to the next screen',
  siguientePantalla: (ya) =>
    ya ? 'There, insert your SIP card to continue.' : 'There is another screen there. Insert your SIP card to continue.',
};

export const diccionarios: Record<Idioma, Diccionario> = { es, va, en };

/** Redondea la distancia como se diría en voz alta: exacta si es corta, de 5 en 5 si no. */
export function redondearMetros(m: number): { valor: number; aprox: boolean } {
  if (m < 10) return { valor: Math.max(1, Math.round(m)), aprox: false };
  return { valor: Math.round(m / 5) * 5, aprox: true };
}

export interface OpcionesTexto {
  /** Añadir la distancia en pasos (voz con perfil visual). */
  conPasos?: boolean;
}

function textoHasta(d: Diccionario, r: Referencia | null): string {
  if (!r) return '';
  switch (r.clase) {
    case 'destino':
      return d.hastaDestino(r.destino);
    case 'punto':
      return d.hastaPunto[r.id];
    case 'pantalla':
      return d.hastaPantalla;
  }
}

/** Texto de un paso en el idioma indicado. */
export function textoPaso(paso: Paso, idioma: Idioma, opciones: OpcionesTexto = {}): string {
  const d = diccionarios[idioma];
  switch (paso.tipo) {
    case 'avanzar': {
      const { valor, aprox } = redondearMetros(paso.metros);
      let dist = d.metros(valor, aprox);
      if (opciones.conPasos) {
        const pasos = Math.max(1, Math.round(paso.metros / METROS_POR_PASO / 5) * 5);
        dist += `, ${d.pasos(pasos)},`;
      }
      const hasta = textoHasta(d, paso.hasta);
      const giro = paso.giro ? d.giro[paso.giro] : '';
      let accion: string;
      if (paso.via === 'rampa') accion = d.rampa(dist, hasta);
      else if (paso.via === 'escalones') accion = d.escalones(dist, hasta);
      else if (paso.giro === 'recto') accion = d.seguirRecto(dist, hasta);
      else accion = d.seguir(dist, hasta);
      return limpiar(`${giro} ${accion}`);
    }
    case 'cambiar_planta': {
      const planta = d.planta(paso.plantaDestino);
      return paso.medio === 'ascensor' ? d.ascensor(paso.nombre, planta) : d.escalera(paso.sube, planta);
    }
    case 'llegada':
      return limpiar(`${d.llegada(paso.destino)} ${paso.lado ? d.puerta[paso.lado] : ''}`);
    case 'siguiente_pantalla':
      return d.siguientePantalla(paso.yaNombrada);
  }
}

/** Quita espacios dobles y comas o espacios sueltos antes del punto. */
function limpiar(texto: string): string {
  return texto
    .replace(/\s+/g, ' ')
    .replace(/,?\s+\./g, '.')
    .replace(/,\./g, '.')
    .trim();
}
