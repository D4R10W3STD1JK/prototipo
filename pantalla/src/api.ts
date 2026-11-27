// Cliente de la API del prototipo y suscripción a eventos en directo.
//
// Dos modos con la misma interfaz:
//   - remoto: el servidor de `server/` (fetch + Server-Sent Events);
//   - local: el mismo almacén del núcleo, en memoria dentro del navegador.
//     Lo usa la demo automática para funcionar sin servidor.

import {
  Almacen,
  ErrorPeticion,
  hospitalFicticio,
  type Ayuda,
  type EstadoAyuda,
  type EstadoGeneral,
  type Evento,
  type Idioma,
  type Paciente,
  type Perfil,
} from '@orientacion/shared';
import { useEffect, useRef } from 'preact/hooks';

export class SinTicket extends Error {}

type CambiosPaciente = { destino?: string; perfil?: Perfil; idioma?: Idioma };

interface Backend {
  estado(): Promise<EstadoGeneral>;
  paciente(sip: string): Promise<Paciente>;
  actualizarPaciente(sip: string, cambios: CambiosPaciente): Promise<Paciente>;
  cambioAvisado(sip: string): Promise<Paciente>;
  pedirAyuda(pantalla: string, sip: string | null): Promise<Ayuda>;
  actualizarAyuda(id: string, estado: EstadoAyuda): Promise<Ayuda>;
  cambiarTramo(id: string, cerrado: boolean): Promise<{ cerrados: string[] }>;
  simularTarjeta(pantalla: string, sip: string): Promise<{ ok: true }>;
  reiniciar(): Promise<EstadoGeneral>;
  /** Se suscribe a los eventos; devuelve la función para darse de baja. */
  suscribir(alRecibir: (e: Evento) => void, alCambiarConexion: (conectado: boolean) => void): () => void;
}

// --- Remoto ------------------------------------------------------------------

async function peticion<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const res = await fetch(`/api${ruta}`, {
    method: metodo,
    headers: cuerpo === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  if (res.status === 404 && ruta.startsWith('/pacientes/')) throw new SinTicket();
  if (!res.ok) throw new Error(`${metodo} ${ruta}: ${res.status}`);
  return (await res.json()) as T;
}

const remoto: Backend = {
  estado: () => peticion('GET', '/estado'),
  paciente: (sip) => peticion('GET', `/pacientes/${encodeURIComponent(sip)}`),
  actualizarPaciente: (sip, cambios) => peticion('PATCH', `/pacientes/${encodeURIComponent(sip)}`, cambios),
  cambioAvisado: (sip) => peticion('POST', `/pacientes/${encodeURIComponent(sip)}/cambio-avisado`),
  pedirAyuda: (pantalla, sip) => peticion('POST', '/ayuda', { pantalla, sip }),
  actualizarAyuda: (id, estado) => peticion('PATCH', `/ayuda/${id}`, { estado }),
  cambiarTramo: (id, cerrado) => peticion('PUT', `/tramos/${encodeURIComponent(id)}`, { cerrado }),
  simularTarjeta: (pantalla, sip) => peticion('POST', '/simular/tarjeta', { pantalla, sip }),
  reiniciar: () => peticion('POST', '/reiniciar'),
  suscribir: (alRecibir, alCambiarConexion) => {
    const fuente = new EventSource('/api/eventos');
    fuente.onmessage = (m) => alRecibir(JSON.parse(m.data) as Evento);
    fuente.onopen = () => alCambiarConexion(true);
    fuente.onerror = () => alCambiarConexion(false);
    return () => fuente.close();
  },
};

// --- Local (en memoria) ----------------------------------------------------------

function crearLocal(): Backend {
  const almacen = new Almacen(hospitalFicticio);
  // Copia profunda: así nadie modifica el estado del almacén por accidente,
  // igual que pasa con el servidor real.
  const copia = <T,>(x: T): T => structuredClone(x);
  const ejecutar = <T,>(f: () => T): Promise<T> =>
    new Promise((resolver, rechazar) => {
      try {
        resolver(copia(f()));
      } catch (e) {
        if (e instanceof ErrorPeticion && e.estado === 404) rechazar(new SinTicket());
        else rechazar(e);
      }
    });
  return {
    estado: () => ejecutar(() => almacen.estado()),
    paciente: (sip) => ejecutar(() => almacen.paciente(sip)),
    actualizarPaciente: (sip, cambios) => ejecutar(() => almacen.actualizarPaciente(sip, cambios)),
    cambioAvisado: (sip) => ejecutar(() => almacen.marcarCambioAvisado(sip)),
    pedirAyuda: (pantalla, sip) => ejecutar(() => almacen.pedirAyuda(pantalla, sip)),
    actualizarAyuda: (id, estado) => ejecutar(() => almacen.actualizarAyuda(id, estado)),
    cambiarTramo: (id, cerrado) => ejecutar(() => ({ cerrados: almacen.cambiarTramo(id, cerrado) })),
    simularTarjeta: (pantalla, sip) => ejecutar(() => (almacen.simularTarjeta(pantalla, sip), { ok: true as const })),
    reiniciar: () => ejecutar(() => (almacen.reiniciar(), almacen.estado())),
    suscribir: (alRecibir, alCambiarConexion) => {
      // Entrega asíncrona, como llegarían por la red.
      const baja = almacen.suscribir((e) => {
        const c = copia(e);
        setTimeout(() => alRecibir(c), 0);
      });
      setTimeout(() => alCambiarConexion(true), 0);
      return baja;
    },
  };
}

let backend: Backend = remoto;

/** Cambia a la API en memoria. Llamar antes de montar la interfaz. */
export function usarBackendLocal(): void {
  backend = crearLocal();
}

export const api = {
  estado: () => backend.estado(),
  paciente: (sip: string) => backend.paciente(sip),
  actualizarPaciente: (sip: string, cambios: CambiosPaciente) => backend.actualizarPaciente(sip, cambios),
  cambioAvisado: (sip: string) => backend.cambioAvisado(sip),
  pedirAyuda: (pantalla: string, sip: string | null) => backend.pedirAyuda(pantalla, sip),
  actualizarAyuda: (id: string, estado: EstadoAyuda) => backend.actualizarAyuda(id, estado),
  cambiarTramo: (id: string, cerrado: boolean) => backend.cambiarTramo(id, cerrado),
  simularTarjeta: (pantalla: string, sip: string) => backend.simularTarjeta(pantalla, sip),
  reiniciar: () => backend.reiniciar(),
};

/** Escucha los eventos del servidor (o del almacén local en la demo). */
export function useEventos(alRecibir: (e: Evento) => void, alCambiarConexion?: (conectado: boolean) => void): void {
  const manejador = useRef(alRecibir);
  manejador.current = alRecibir;
  const conexion = useRef(alCambiarConexion);
  conexion.current = alCambiarConexion;
  useEffect(
    () =>
      backend.suscribir(
        (e) => manejador.current(e),
        (c) => conexion.current?.(c),
      ),
    [],
  );
}
