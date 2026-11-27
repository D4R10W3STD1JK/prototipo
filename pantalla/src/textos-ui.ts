// Textos fijos de la interfaz de la pantalla (los de las rutas están en el núcleo).

import type { Destino, Idioma } from '@orientacion/shared';

export interface TextosUI {
  nombreIdioma: string;
  suDestino: string;
  planta: (n: number) => string;
  repetir: string;
  idioma: string;
  alMovil: string;
  ayuda: string;
  ustedEstaAqui: string;
  puntoInformacion: string;
  nombreDestino: (d: Destino) => string;
}

const nombre = (tabla: Record<Destino['tipo'], string>) => (d: Destino) =>
  d.tipo === 'consulta' ? `${tabla.consulta} ${d.codigo}` : tabla[d.tipo];

export const textosUI: Record<Idioma, TextosUI> = {
  es: {
    nombreIdioma: 'Castellano',
    suDestino: 'Su destino',
    planta: (n) => (n === 0 ? 'Planta baja' : `Planta ${n}`),
    repetir: 'Repetir',
    idioma: 'Idioma',
    alMovil: 'Llevar al móvil',
    ayuda: 'Necesito ayuda',
    ustedEstaAqui: 'Usted está aquí',
    puntoInformacion: 'Punto',
    nombreDestino: nombre({
      consulta: 'Consulta',
      servicio: 'Servicio',
      aseo: 'Aseos',
      cafeteria: 'Cafetería',
      salida: 'Salida',
      admision: 'Admisión',
    }),
  },
  va: {
    nombreIdioma: 'Valencià',
    suDestino: 'La seua destinació',
    planta: (n) => (n === 0 ? 'Planta baixa' : `Planta ${n}`),
    repetir: 'Repetir',
    idioma: 'Idioma',
    alMovil: 'Portar al mòbil',
    ayuda: 'Necessite ajuda',
    ustedEstaAqui: 'Vosté està ací',
    puntoInformacion: 'Punt',
    nombreDestino: nombre({
      consulta: 'Consulta',
      servicio: 'Servei',
      aseo: 'Lavabos',
      cafeteria: 'Cafeteria',
      salida: 'Eixida',
      admision: 'Admissió',
    }),
  },
  en: {
    nombreIdioma: 'English',
    suDestino: 'Your destination',
    planta: (n) => (n === 0 ? 'Ground floor' : `Floor ${n}`),
    repetir: 'Repeat',
    idioma: 'Language',
    alMovil: 'Send to phone',
    ayuda: 'I need help',
    ustedEstaAqui: 'You are here',
    puntoInformacion: 'Point',
    nombreDestino: nombre({
      consulta: 'Room',
      servicio: 'Service',
      aseo: 'Toilets',
      cafeteria: 'Cafeteria',
      salida: 'Exit',
      admision: 'Admissions',
    }),
  },
};

export const ORDEN_IDIOMAS: Idioma[] = ['es', 'va', 'en'];
