import { describe, expect, it } from 'vitest';
import {
  calcularRuta,
  clasificarGiro,
  crearGrafo,
  diferenciaRumbo,
  hospitalFicticio as H,
  Planificador,
  rumbo,
  validarHospital,
  type Hospital,
  type Perfil,
  type Tramo,
} from '../src/index.ts';

const PERFILES: Perfil[] = ['estandar', 'accesible', 'menor_esfuerzo', 'visual'];
const nodo = (id: string) => H.nodos.find((n) => n.id === id)!;
const destino = (id: string) => H.destinos.find((d) => d.id === id)!;
const pantalla = (id: string) => H.pantallas.find((p) => p.id === id)!;
const tiposDe = (tramos: Tramo[]) => tramos.map((t) => t.tipo);

describe('datos del hospital ficticio', () => {
  it('son coherentes y todo destino es alcanzable desde toda pantalla con todo perfil', () => {
    expect(validarHospital(H)).toEqual([]);
  });

  it('detecta un tramo que apunta a un nodo inexistente', () => {
    const roto: Hospital = { ...H, tramos: [...H.tramos, { a: '0-c14', b: 'no-existe', tipo: 'pasillo', ancho: 2 }] };
    expect(validarHospital(roto)).toContain('Tramo 0-c14 → no-existe con un nodo inexistente');
  });
});

describe('geometría de rumbos y giros', () => {
  it('mide el rumbo como una brújula', () => {
    const o = { id: 'o', planta: 0, x: 0, y: 0 };
    expect(rumbo(o, { ...o, y: 1 })).toBe(0);
    expect(rumbo(o, { ...o, x: 1 })).toBe(90);
    expect(rumbo(o, { ...o, y: -1 })).toBe(180);
    expect(rumbo(o, { ...o, x: -1 })).toBe(270);
  });

  it('mirando al este, el norte queda a la izquierda y el sur a la derecha', () => {
    expect(clasificarGiro(diferenciaRumbo(90, 0))).toBe('izquierda');
    expect(clasificarGiro(diferenciaRumbo(90, 180))).toBe('derecha');
    expect(clasificarGiro(diferenciaRumbo(90, 90))).toBe('recto');
    expect(clasificarGiro(diferenciaRumbo(90, 270))).toBe('atras');
    expect(clasificarGiro(diferenciaRumbo(0, 45))).toBe('ligeramente_derecha');
  });

  it('normaliza la diferencia al cruzar el norte', () => {
    expect(diferenciaRumbo(350, 10)).toBe(20);
    expect(diferenciaRumbo(10, 350)).toBe(-20);
  });
});

describe('perfiles de ruta', () => {
  const grafo = crearGrafo(H);

  it('la ruta accesible nunca usa escaleras ni escalones', () => {
    for (const p of H.pantallas) {
      for (const d of H.destinos) {
        for (const perfil of ['accesible', 'menor_esfuerzo'] as const) {
          const ruta = calcularRuta(grafo, p.nodo, d.nodo, perfil)!;
          expect(tiposDe(ruta.tramos), `${p.id} → ${d.id} (${perfil})`).not.toContain('escalera');
          expect(tiposDe(ruta.tramos), `${p.id} → ${d.id} (${perfil})`).not.toContain('escalones');
        }
      }
    }
  });

  it('para subir una planta, la estándar va por la escalera y la accesible por el ascensor', () => {
    const origen = pantalla('P0-01').nodo;
    const fin = destino('consulta-1.03').nodo;
    expect(tiposDe(calcularRuta(grafo, origen, fin, 'estandar')!.tramos)).toContain('escalera');
    expect(tiposDe(calcularRuta(grafo, origen, fin, 'accesible')!.tramos)).toContain('ascensor');
  });

  it('a radiología, la estándar pasa por los escalones y la accesible por la rampa', () => {
    const origen = pantalla('P0-03').nodo;
    const fin = destino('consulta-0.05').nodo;
    expect(tiposDe(calcularRuta(grafo, origen, fin, 'estandar')!.tramos)).toContain('escalones');
    const accesible = calcularRuta(grafo, origen, fin, 'accesible')!;
    expect(tiposDe(accesible.tramos)).toContain('rampa');
    expect(accesible.metros).toBeGreaterThan(calcularRuta(grafo, origen, fin, 'estandar')!.metros);
  });

  it('la ruta empieza y acaba en los nodos pedidos y es continua', () => {
    const ruta = calcularRuta(grafo, '0-entrada', '1-1.07', 'accesible')!;
    expect(ruta.nodos[0]!.id).toBe('0-entrada');
    expect(ruta.nodos.at(-1)!.id).toBe('1-1.07');
    expect(ruta.tramos).toHaveLength(ruta.nodos.length - 1);
    ruta.tramos.forEach((t, i) => {
      const extremos = [ruta.nodos[i]!.id, ruta.nodos[i + 1]!.id].sort();
      expect([t.a, t.b].sort()).toEqual(extremos);
    });
  });
});

describe('perfil visual', () => {
  // Dos caminos de 20 m de S a T: uno con un giro y otro con dos.
  const n = (id: string, x: number, y: number) => ({ id, planta: 0, x, y });
  const p = (a: string, b: string, extra: Partial<Tramo> = {}): Tramo => ({ a, b, tipo: 'pasillo', ancho: 2, ...extra });
  const mini = (tramos: Tramo[], nodos = [n('S', 0, 0), n('T', 10, 10), n('A', 0, 10), n('B1', 5, 0), n('B2', 5, 10)]) =>
    crearGrafo({ nombre: 'mini', plantas: [0], nodos, tramos, pantallas: [], destinos: [], recintos: [] });

  it('prefiere el camino con menos giros a igual distancia', () => {
    const g = mini([p('S', 'B1'), p('B1', 'B2'), p('B2', 'T'), p('S', 'A'), p('A', 'T')]);
    expect(calcularRuta(g, 'S', 'T', 'visual')!.nodos.map((x) => x.id)).toEqual(['S', 'A', 'T']);
  });

  it('prefiere un camino algo más largo si tiene guía podotáctil', () => {
    const g = mini(
      [p('S', 'T'), p('S', 'M', { podotactil: true }), p('M', 'T', { podotactil: true })],
      [n('S', 0, 0), n('T', 20, 0), n('M', 10, 2)],
    );
    expect(calcularRuta(g, 'S', 'T', 'estandar')!.nodos.map((x) => x.id)).toEqual(['S', 'T']);
    expect(calcularRuta(g, 'S', 'T', 'visual')!.nodos.map((x) => x.id)).toEqual(['S', 'M', 'T']);
  });
});

describe('qué tramo da cada pantalla', () => {
  const plan = new Planificador(H);
  const guia = (p: string, d: string, perfil: Perfil) => {
    const r = plan.guiar(p, d, perfil);
    if (!r.ok) throw new Error(r.motivo);
    return r.guia;
  };
  const hasta = (p: string, d: string, perfil: Perfil) => {
    const g = guia(p, d, perfil);
    return g.hasta.tipo === 'destino' ? 'destino' : g.hasta.pantalla.id;
  };

  it('a una consulta de otra planta: entrada → vestíbulo → planta 1 → consulta', () => {
    expect(hasta('P0-01', 'consulta-1.03', 'accesible')).toBe('P0-02');
    expect(hasta('P0-02', 'consulta-1.03', 'accesible')).toBe('P1-01');
    expect(hasta('P1-01', 'consulta-1.03', 'accesible')).toBe('destino');
  });

  it('no obliga a parar en una pantalla a mitad de un pasillo recto', () => {
    // P0-02 está en el camino a radiología, pero hasta P0-03 todo es recto.
    expect(hasta('P0-01', 'consulta-0.05', 'accesible')).toBe('P0-03');
  });

  it('guía directo al destino si el tramo es sencillo', () => {
    expect(hasta('P0-01', 'consulta-0.01', 'estandar')).toBe('destino');
    expect(hasta('P0-01', 'cafeteria', 'menor_esfuerzo')).toBe('destino');
  });

  it('siguiendo las pantallas se llega siempre al destino, sin bucles', () => {
    for (const p of H.pantallas) {
      for (const d of H.destinos) {
        for (const perfil of PERFILES) {
          let actual = p.id;
          const visitadas = [actual];
          for (;;) {
            const g = guia(actual, d.id, perfil);
            if (g.hasta.tipo === 'destino') break;
            actual = g.hasta.pantalla.id;
            expect(visitadas, `${p.id} → ${d.id} (${perfil})`).not.toContain(actual);
            visitadas.push(actual);
          }
        }
      }
    }
  });

  it('con el ascensor averiado no hay ruta accesible a la planta 1, pero sí estándar', () => {
    const p = new Planificador(H);
    p.cerrarTramo(H.tramos.find((t) => t.tipo === 'ascensor')!);
    expect(p.guiar('P0-01', 'consulta-1.03', 'accesible')).toEqual({ ok: false, motivo: 'sin_ruta' });
    expect(p.guiar('P0-01', 'consulta-1.03', 'estandar').ok).toBe(true);
    p.abrirTramo(H.tramos.find((t) => t.tipo === 'ascensor')!);
    expect(p.guiar('P0-01', 'consulta-1.03', 'accesible').ok).toBe(true);
  });

  it('informa de pantallas o destinos desconocidos', () => {
    expect(plan.guiar('P9-99', 'consulta-1.03', 'estandar')).toEqual({ ok: false, motivo: 'pantalla_desconocida' });
    expect(plan.guiar('P0-01', 'no-existe', 'estandar')).toEqual({ ok: false, motivo: 'destino_desconocido' });
  });

  it('el nodo final de cada tramo es la pantalla anunciada', () => {
    const g = guia('P0-01', 'consulta-1.03', 'accesible');
    expect(g.hasta.tipo).toBe('pantalla');
    if (g.hasta.tipo === 'pantalla') expect(g.rutaTramo.nodos.at(-1)!.id).toBe(g.hasta.pantalla.nodo);
    expect(nodo(g.pantalla.nodo).id).toBe(g.rutaTramo.nodos[0]!.id);
  });
});
