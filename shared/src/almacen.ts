// Estado del prototipo en memoria. En producción sería una base de datos y
// los cambios de consulta llegarían del sistema de citas (HL7/FHIR); aquí
// los provoca el panel de simulación.
//
// Está en el núcleo compartido para que lo use el servidor y también la demo
// automática, que funciona en el navegador sin servidor.

import { esSipValida, type Ayuda, type EstadoAyuda, type EstadoGeneral, type Evento, type Paciente } from './api.ts';
import { idTramo } from './rutas.ts';
import type { Hospital, IdDestino, IdPantalla, Idioma, Perfil } from './tipos.ts';

/** Pacientes de prueba con SIP y tickets ficticios. */
export const PACIENTES_DEMO: Omit<Paciente, 'cambio'>[] = [
  { sip: '10000001', ticket: 'A-001', destino: 'consulta-1.03', perfil: 'accesible', idioma: 'es' },
  { sip: '10000002', ticket: 'A-002', destino: 'consulta-0.05', perfil: 'estandar', idioma: 'va' },
  { sip: '10000003', ticket: 'A-003', destino: 'consulta-1.07', perfil: 'visual', idioma: 'es' },
  { sip: '10000004', ticket: 'A-004', destino: 'consulta-0.01', perfil: 'menor_esfuerzo', idioma: 'en' },
];

const PERFILES: Perfil[] = ['estandar', 'accesible', 'menor_esfuerzo', 'visual'];
const IDIOMAS: Idioma[] = ['es', 'va', 'en'];

export class ErrorPeticion extends Error {
  readonly estado: number;
  constructor(estado: number, mensaje: string) {
    super(mensaje);
    this.estado = estado;
  }
}

export class Almacen {
  private readonly hospital: Hospital;
  private readonly pacientes = new Map<string, Paciente>();
  private readonly ayudas = new Map<string, Ayuda>();
  private readonly cerrados = new Set<string>();
  private readonly oyentes = new Set<(e: Evento) => void>();
  private siguienteAyuda = 1;
  private readonly ahora: () => number;

  constructor(hospital: Hospital, ahora: () => number = Date.now) {
    this.hospital = hospital;
    this.ahora = ahora;
    this.reiniciar();
  }

  /** Vuelve al estado inicial de la demo. */
  reiniciar(): void {
    this.pacientes.clear();
    this.ayudas.clear();
    this.cerrados.clear();
    for (const p of PACIENTES_DEMO) this.pacientes.set(p.sip, { ...p, cambio: null });
    for (const p of this.pacientes.values()) this.emitir({ tipo: 'paciente', paciente: p });
    this.emitir({ tipo: 'tramos', cerrados: [] });
  }

  suscribir(oyente: (e: Evento) => void): () => void {
    this.oyentes.add(oyente);
    return () => this.oyentes.delete(oyente);
  }

  private emitir(e: Evento): void {
    for (const o of this.oyentes) o(e);
  }

  estado(): EstadoGeneral {
    return {
      pacientes: [...this.pacientes.values()],
      ayudas: [...this.ayudas.values()].filter((a) => a.estado !== 'cerrada'),
      cerrados: [...this.cerrados],
    };
  }

  paciente(sip: string): Paciente {
    if (!esSipValida(sip)) throw new ErrorPeticion(400, 'SIP no válida');
    const p = this.pacientes.get(sip);
    if (!p) throw new ErrorPeticion(404, 'No hay ningún ticket activo para esta SIP');
    return p;
  }

  /** Cambios desde el panel. Un cambio de destino queda pendiente de avisar. */
  actualizarPaciente(sip: string, cambios: { destino?: unknown; perfil?: unknown; idioma?: unknown }): Paciente {
    const p = this.paciente(sip);
    if (cambios.destino !== undefined) {
      const destino = String(cambios.destino) as IdDestino;
      if (!this.hospital.destinos.some((d) => d.id === destino)) throw new ErrorPeticion(400, 'Destino desconocido');
      if (destino !== p.destino) {
        // Si ya había un cambio sin avisar, el "antes" sigue siendo el que conoce el paciente.
        const anterior = p.cambio && !p.cambio.avisado ? p.cambio.anterior : p.destino;
        p.cambio = anterior === destino ? null : { anterior, avisado: false };
        p.destino = destino;
      }
    }
    if (cambios.perfil !== undefined) {
      if (!PERFILES.includes(cambios.perfil as Perfil)) throw new ErrorPeticion(400, 'Perfil desconocido');
      p.perfil = cambios.perfil as Perfil;
    }
    if (cambios.idioma !== undefined) {
      if (!IDIOMAS.includes(cambios.idioma as Idioma)) throw new ErrorPeticion(400, 'Idioma desconocido');
      p.idioma = cambios.idioma as Idioma;
    }
    this.emitir({ tipo: 'paciente', paciente: p });
    return p;
  }

  /** Una pantalla ya ha mostrado el aviso de cambio de consulta. */
  marcarCambioAvisado(sip: string): Paciente {
    const p = this.paciente(sip);
    if (p.cambio) {
      p.cambio.avisado = true;
      this.emitir({ tipo: 'paciente', paciente: p });
    }
    return p;
  }

  pedirAyuda(pantalla: unknown, sip: unknown): Ayuda {
    const idPantalla = String(pantalla) as IdPantalla;
    if (!this.hospital.pantallas.some((p) => p.id === idPantalla)) throw new ErrorPeticion(400, 'Pantalla desconocida');
    const sipValida = typeof sip === 'string' && this.pacientes.has(sip) ? sip : null;
    // Si ya hay un aviso abierto en esa pantalla, se reutiliza en lugar de duplicarlo.
    const abierta = [...this.ayudas.values()].find((a) => a.pantalla === idPantalla && a.estado !== 'cerrada');
    if (abierta) return abierta;
    const t = this.ahora();
    const ayuda: Ayuda = {
      id: String(this.siguienteAyuda++),
      pantalla: idPantalla,
      sip: sipValida,
      estado: 'pendiente',
      creada: t,
      actualizada: t,
    };
    this.ayudas.set(ayuda.id, ayuda);
    this.emitir({ tipo: 'ayuda', ayuda });
    return ayuda;
  }

  actualizarAyuda(id: string, estado: unknown): Ayuda {
    const a = this.ayudas.get(id);
    if (!a) throw new ErrorPeticion(404, 'Aviso de ayuda desconocido');
    if (!['pendiente', 'en_camino', 'cerrada'].includes(estado as string)) throw new ErrorPeticion(400, 'Estado desconocido');
    a.estado = estado as EstadoAyuda;
    a.actualizada = this.ahora();
    this.emitir({ tipo: 'ayuda', ayuda: a });
    return a;
  }

  cambiarTramo(id: string, cerrado: unknown): string[] {
    if (!this.hospital.tramos.some((t) => idTramo(t) === id)) throw new ErrorPeticion(404, 'Tramo desconocido');
    if (cerrado === true) this.cerrados.add(id);
    else if (cerrado === false) this.cerrados.delete(id);
    else throw new ErrorPeticion(400, 'Falta "cerrado": true o false');
    const lista = [...this.cerrados];
    this.emitir({ tipo: 'tramos', cerrados: lista });
    return lista;
  }

  /** Lectura de tarjeta simulada desde el panel. */
  simularTarjeta(pantalla: unknown, sip: unknown): void {
    const idPantalla = String(pantalla);
    if (!this.hospital.pantallas.some((p) => p.id === idPantalla)) throw new ErrorPeticion(400, 'Pantalla desconocida');
    if (typeof sip !== 'string' || !esSipValida(sip)) throw new ErrorPeticion(400, 'SIP no válida');
    this.emitir({ tipo: 'tarjeta', pantalla: idPantalla, sip });
  }
}
