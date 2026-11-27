// Cliente de la API del prototipo y suscripción a eventos en directo.

import type { Ayuda, EstadoAyuda, EstadoGeneral, Evento, Idioma, Paciente, Perfil } from '@orientacion/shared';
import { useEffect, useRef } from 'preact/hooks';

export class SinTicket extends Error {}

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

export const api = {
  estado: () => peticion<EstadoGeneral>('GET', '/estado'),
  paciente: (sip: string) => peticion<Paciente>('GET', `/pacientes/${encodeURIComponent(sip)}`),
  actualizarPaciente: (sip: string, cambios: { destino?: string; perfil?: Perfil; idioma?: Idioma }) =>
    peticion<Paciente>('PATCH', `/pacientes/${encodeURIComponent(sip)}`, cambios),
  cambioAvisado: (sip: string) => peticion<Paciente>('POST', `/pacientes/${encodeURIComponent(sip)}/cambio-avisado`),
  pedirAyuda: (pantalla: string, sip: string | null) => peticion<Ayuda>('POST', '/ayuda', { pantalla, sip }),
  actualizarAyuda: (id: string, estado: EstadoAyuda) => peticion<Ayuda>('PATCH', `/ayuda/${id}`, { estado }),
  cambiarTramo: (id: string, cerrado: boolean) =>
    peticion<{ cerrados: string[] }>('PUT', `/tramos/${encodeURIComponent(id)}`, { cerrado }),
  simularTarjeta: (pantalla: string, sip: string) => peticion<{ ok: true }>('POST', '/simular/tarjeta', { pantalla, sip }),
  reiniciar: () => peticion<EstadoGeneral>('POST', '/reiniciar'),
};

/** Escucha los eventos del servidor. El navegador reconecta solo si se corta. */
export function useEventos(alRecibir: (e: Evento) => void, alCambiarConexion?: (conectado: boolean) => void): void {
  const manejador = useRef(alRecibir);
  manejador.current = alRecibir;
  const conexion = useRef(alCambiarConexion);
  conexion.current = alCambiarConexion;
  useEffect(() => {
    const fuente = new EventSource('/api/eventos');
    fuente.onmessage = (m) => manejador.current(JSON.parse(m.data) as Evento);
    fuente.onopen = () => conexion.current?.(true);
    fuente.onerror = () => conexion.current?.(false);
    return () => fuente.close();
  }, []);
}
