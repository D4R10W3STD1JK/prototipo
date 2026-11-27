// Tipos que intercambian el servidor, las pantallas y el panel.
//
// Por privacidad, el servidor solo guarda lo imprescindible para guiar: SIP,
// número de ticket, destino, perfil e idioma. Ni nombre ni datos clínicos.

import type { IdDestino, IdPantalla, Idioma, Perfil } from './tipos.ts';

export interface Paciente {
  sip: string;
  ticket: string;
  destino: IdDestino;
  perfil: Perfil;
  idioma: Idioma;
  /** Último cambio de consulta y si alguna pantalla ya lo ha avisado. */
  cambio: { anterior: IdDestino; avisado: boolean } | null;
}

export type EstadoAyuda = 'pendiente' | 'en_camino' | 'cerrada';

export interface Ayuda {
  id: string;
  pantalla: IdPantalla;
  /** SIP del paciente si la pantalla lo tenía identificado. */
  sip: string | null;
  estado: EstadoAyuda;
  /** Milisegundos desde 1970 (Date.now()). */
  creada: number;
  actualizada: number;
}

export interface EstadoGeneral {
  pacientes: Paciente[];
  ayudas: Ayuda[];
  /** Identificadores (idTramo) de tramos cerrados: ascensor averiado, obras. */
  cerrados: string[];
}

/** Eventos que el servidor envía por Server-Sent Events en /api/eventos. */
export type Evento =
  | { tipo: 'paciente'; paciente: Paciente }
  | { tipo: 'ayuda'; ayuda: Ayuda }
  | { tipo: 'tramos'; cerrados: string[] }
  /** Lectura de tarjeta simulada desde el panel para una pantalla concreta. */
  | { tipo: 'tarjeta'; pantalla: IdPantalla; sip: string };

/** Formato de SIP aceptado en el prototipo: solo dígitos, de 6 a 12. */
export const esSipValida = (sip: string): boolean => /^\d{6,12}$/.test(sip);
