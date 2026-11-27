import { describe, expect, it } from 'vitest';
import { hospitalFicticio, idTramo, type Evento } from '@orientacion/shared';
import { Almacen } from '../src/almacen.ts';

const nuevo = () => {
  const a = new Almacen(hospitalFicticio, () => 1000);
  const eventos: Evento[] = [];
  a.suscribir((e) => eventos.push(e));
  return { a, eventos };
};

describe('pacientes', () => {
  it('devuelve el ticket activo de una SIP y rechaza SIP inválidas o desconocidas', () => {
    const { a } = nuevo();
    expect(a.paciente('10000001')).toMatchObject({ ticket: 'A-001', destino: 'consulta-1.03' });
    expect(() => a.paciente('abc')).toThrow('SIP no válida');
    expect(() => a.paciente('99999999')).toThrow('No hay ningún ticket activo');
  });

  it('un cambio de consulta queda pendiente de avisar y se emite', () => {
    const { a, eventos } = nuevo();
    a.actualizarPaciente('10000001', { destino: 'consulta-1.05' });
    expect(a.paciente('10000001').cambio).toEqual({ anterior: 'consulta-1.03', avisado: false });
    expect(eventos.at(-1)).toMatchObject({ tipo: 'paciente', paciente: { destino: 'consulta-1.05' } });
    a.marcarCambioAvisado('10000001');
    expect(a.paciente('10000001').cambio).toEqual({ anterior: 'consulta-1.03', avisado: true });
  });

  it('dos cambios seguidos sin avisar conservan la consulta que conoce el paciente', () => {
    const { a } = nuevo();
    a.actualizarPaciente('10000001', { destino: 'consulta-1.05' });
    a.actualizarPaciente('10000001', { destino: 'consulta-1.06' });
    expect(a.paciente('10000001').cambio).toEqual({ anterior: 'consulta-1.03', avisado: false });
    // Si vuelve a la original antes de avisar, no hay nada que avisar.
    a.actualizarPaciente('10000001', { destino: 'consulta-1.03' });
    expect(a.paciente('10000001').cambio).toBeNull();
  });

  it('rechaza destinos, perfiles o idiomas desconocidos', () => {
    const { a } = nuevo();
    expect(() => a.actualizarPaciente('10000001', { destino: 'quirofano' })).toThrow('Destino desconocido');
    expect(() => a.actualizarPaciente('10000001', { perfil: 'rapido' })).toThrow('Perfil desconocido');
    expect(() => a.actualizarPaciente('10000001', { idioma: 'fr' })).toThrow('Idioma desconocido');
  });
});

describe('avisos de ayuda', () => {
  it('crea un aviso, lo pasa a "en camino" y lo cierra', () => {
    const { a } = nuevo();
    const ayuda = a.pedirAyuda('P0-02', '10000001');
    expect(ayuda).toMatchObject({ pantalla: 'P0-02', sip: '10000001', estado: 'pendiente' });
    a.actualizarAyuda(ayuda.id, 'en_camino');
    expect(a.estado().ayudas[0]!.estado).toBe('en_camino');
    a.actualizarAyuda(ayuda.id, 'cerrada');
    expect(a.estado().ayudas).toEqual([]);
  });

  it('no duplica avisos abiertos de la misma pantalla', () => {
    const { a } = nuevo();
    const primero = a.pedirAyuda('P0-02', null);
    expect(a.pedirAyuda('P0-02', null).id).toBe(primero.id);
  });

  it('no guarda una SIP que no corresponde a ningún ticket', () => {
    const { a } = nuevo();
    expect(a.pedirAyuda('P0-01', '55555555').sip).toBeNull();
  });
});

describe('tramos cerrados', () => {
  it('cierra y abre el ascensor', () => {
    const { a, eventos } = nuevo();
    const ascensor = idTramo(hospitalFicticio.tramos.find((t) => t.tipo === 'ascensor')!);
    expect(a.cambiarTramo(ascensor, true)).toEqual([ascensor]);
    expect(eventos.at(-1)).toEqual({ tipo: 'tramos', cerrados: [ascensor] });
    expect(a.cambiarTramo(ascensor, false)).toEqual([]);
    expect(() => a.cambiarTramo('no~existe', true)).toThrow('Tramo desconocido');
  });
});
