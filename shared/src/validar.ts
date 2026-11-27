// Comprobaciones de coherencia de los datos de un hospital. Se ejecutan en los
// tests y deberían ejecutarse al cargar un mapa nuevo: un error aquí es una
// ruta imposible o, peor, una ruta "accesible" que pasa por una escalera.

import { calcularRuta, crearGrafo } from './rutas.ts';
import type { Hospital, Perfil } from './tipos.ts';

const PERFILES: Perfil[] = ['estandar', 'accesible', 'menor_esfuerzo', 'visual'];

export function validarHospital(h: Hospital): string[] {
  const errores: string[] = [];
  const ids = new Set<string>();
  for (const n of h.nodos) {
    if (ids.has(n.id)) errores.push(`Nodo duplicado: ${n.id}`);
    ids.add(n.id);
    if (!h.plantas.includes(n.planta)) errores.push(`Nodo ${n.id} en una planta que no existe: ${n.planta}`);
  }
  for (const t of h.tramos) {
    if (!ids.has(t.a) || !ids.has(t.b)) errores.push(`Tramo ${t.a} → ${t.b} con un nodo inexistente`);
    if (t.ancho <= 0) errores.push(`Tramo ${t.a} → ${t.b} sin ancho`);
    if (t.tipo === 'rampa' && t.pendiente === undefined) errores.push(`Rampa ${t.a} → ${t.b} sin pendiente`);
  }
  const pantallas = new Set<string>();
  for (const p of h.pantallas) {
    if (pantallas.has(p.id)) errores.push(`Pantalla duplicada: ${p.id}`);
    pantallas.add(p.id);
    if (!ids.has(p.nodo)) errores.push(`Pantalla ${p.id} en un nodo inexistente: ${p.nodo}`);
  }
  for (const d of h.destinos) {
    if (!ids.has(d.nodo)) errores.push(`Destino ${d.id} en un nodo inexistente: ${d.nodo}`);
  }
  const idsDestinos = new Set(h.destinos.map((d) => d.id));
  for (const r of h.recintos) {
    if (r.destino && !idsDestinos.has(r.destino)) errores.push(`Recinto ${r.id} con un destino inexistente: ${r.destino}`);
  }
  if (errores.length > 0) return errores;

  // Todo destino tiene que ser alcanzable desde toda pantalla con todos los perfiles.
  const grafo = crearGrafo(h);
  for (const p of h.pantallas) {
    for (const d of h.destinos) {
      for (const perfil of PERFILES) {
        if (!calcularRuta(grafo, p.nodo, d.nodo, perfil)) {
          errores.push(`Sin ruta ${perfil} desde ${p.id} hasta ${d.id}`);
        }
      }
    }
  }
  return errores;
}
