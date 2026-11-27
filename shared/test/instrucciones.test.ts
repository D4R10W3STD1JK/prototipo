import { describe, expect, it } from 'vitest';
import {
  hospitalFicticio as H,
  pictogramaPaso,
  Planificador,
  redondearMetros,
  textoPaso,
  type Guia,
  type Idioma,
  type Paso,
  type Perfil,
} from '../src/index.ts';

const IDIOMAS: Idioma[] = ['es', 'va', 'en'];
const PERFILES: Perfil[] = ['estandar', 'accesible', 'menor_esfuerzo', 'visual'];
const plan = new Planificador(H);

const guia = (p: string, d: string, perfil: Perfil): Guia => {
  const r = plan.guiar(p, d, perfil);
  if (!r.ok) throw new Error(r.motivo);
  return r.guia;
};
const textos = (p: string, d: string, perfil: Perfil, idioma: Idioma = 'es') =>
  guia(p, d, perfil).pasos.map((paso) => textoPaso(paso, idioma));

describe('pasos de la ruta', () => {
  it('traduce el rumbo del plano a izquierda o derecha según hacia dónde mira la pantalla', () => {
    // P1-01 mira al sur; la consulta 1.03 está al oeste y luego al norte.
    expect(textos('P1-01', 'consulta-1.03', 'accesible')).toEqual([
      'Gire a su derecha. Siga 8 metros.',
      'Ha llegado a la consulta 1.03. La puerta está a su derecha.',
    ]);
  });

  it('pide dar la vuelta si el destino queda a la espalda', () => {
    expect(textos('P0-01', 'salida', 'estandar')).toEqual([
      'Dé la vuelta. Siga 6 metros hasta la salida.',
      'Ha llegado a la salida.',
    ]);
  });

  it('al salir del ascensor la persona mira al revés de como entró', () => {
    const pasos = guia('P0-02', 'consulta-1.03', 'accesible').pasos;
    const iAscensor = pasos.findIndex((p) => p.tipo === 'cambiar_planta');
    const despues = pasos[iAscensor + 1] as Extract<Paso, { tipo: 'avanzar' }>;
    expect(despues.tipo).toBe('avanzar');
    expect(despues.giro).toBe('recto');
  });

  it('tramo con ascensor hasta la pantalla de la planta 1', () => {
    expect(textos('P0-02', 'consulta-1.03', 'accesible')).toEqual([
      'Siga recto 4 metros hasta los ascensores.',
      'Tome el ascensor A. Vaya a la planta 1.',
      'Siga recto 4 metros hasta la siguiente pantalla.',
      'Allí, introduzca su tarjeta SIP para seguir.',
    ]);
  });

  it('ruta accesible por la rampa hasta radiología', () => {
    expect(textos('P0-03', 'consulta-0.05', 'accesible')).toEqual([
      'Gire a su derecha. Siga 6 metros hasta la rampa.',
      'Gire a su izquierda. Siga por la rampa unos 10 metros.',
      'Gire a su izquierda. Siga 6 metros hasta la zona de radiología.',
      'Ha llegado a la consulta 0.05. La puerta está delante de usted.',
    ]);
  });

  it('avisa de los escalones en la ruta estándar', () => {
    expect(textos('P0-03', 'consulta-0.05', 'estandar')[0]).toBe(
      'Cuidado: hay escalones. Siga unos 10 metros hasta la zona de radiología.',
    );
  });

  it('agrupa los tramos rectos seguidos en un solo paso', () => {
    const pasos = guia('P0-01', 'consulta-0.05', 'accesible').pasos;
    expect(pasos).toHaveLength(2);
    expect(pasos[0]).toMatchObject({ tipo: 'avanzar', giro: 'recto', metros: 40 });
  });
});

describe('textos', () => {
  it('existen en los tres idiomas y están bien formados para todas las rutas', () => {
    for (const p of H.pantallas) {
      for (const d of H.destinos) {
        for (const perfil of PERFILES) {
          for (const paso of guia(p.id, d.id, perfil).pasos) {
            for (const idioma of IDIOMAS) {
              for (const conPasos of [false, true]) {
                const t = textoPaso(paso, idioma, { conPasos });
                const ctx = `${p.id} → ${d.id} (${perfil}, ${idioma}): "${t}"`;
                expect(t.length, ctx).toBeGreaterThan(0);
                expect(t, ctx).not.toMatch(/\{|\}|undefined|null|NaN|\s\s|\s[.,]|,\.|\.\./);
                expect(t, ctx).toMatch(/^[A-ZÁÉÍÓÚÀÈÒ]/);
                expect(t, ctx).toMatch(/\.$/);
              }
            }
          }
        }
      }
    }
  });

  it('dice la ruta en valenciano', () => {
    expect(textos('P1-01', 'consulta-1.03', 'accesible', 'va')).toEqual([
      'Gire a la seua dreta. Continue 8 metres.',
      'Ha arribat a la consulta 1.03. La porta està a la seua dreta.',
    ]);
  });

  it('dice la ruta en inglés', () => {
    expect(textos('P0-02', 'consulta-1.03', 'accesible', 'en')).toEqual([
      'Go straight ahead 4 metres to the lifts.',
      'Take lift A. Go to floor 1.',
      'Go straight ahead 4 metres to the next screen.',
      'There, insert your SIP card to continue.',
    ]);
  });

  it('añade la distancia en pasos para la voz del perfil visual', () => {
    const paso = guia('P1-01', 'consulta-1.07', 'visual').pasos[0]!;
    expect(textoPaso(paso, 'es', { conPasos: true })).toBe('Gire a su izquierda. Siga unos 15 metros, unos 25 pasos.');
  });

  it('nunca nombra una especialidad, solo el código de la consulta', () => {
    const t = textos('P1-01', 'consulta-1.03', 'accesible').join(' ');
    expect(t).toContain('1.03');
    expect(t).not.toMatch(/oncolog|cardiolog|psiquiatr|ginecolog/i);
  });

  it('redondea las distancias como se dirían en voz alta', () => {
    expect(redondearMetros(4.3)).toEqual({ valor: 4, aprox: false });
    expect(redondearMetros(23)).toEqual({ valor: 25, aprox: true });
    expect(redondearMetros(0.2)).toEqual({ valor: 1, aprox: false });
  });
});

describe('pictogramas', () => {
  it('asigna flecha y referencia a cada paso', () => {
    const pasos = guia('P0-02', 'consulta-1.03', 'accesible').pasos;
    expect(pasos.map(pictogramaPaso)).toEqual([
      { flecha: 'recto', referencia: 'ascensor' },
      { flecha: 'subir', referencia: 'ascensor' },
      { flecha: 'recto', referencia: 'pantalla' },
      { flecha: 'llegada', referencia: 'pantalla' },
    ]);
  });

  it('usa el pictograma de rampa o escalones según la vía', () => {
    expect(pictogramaPaso(guia('P0-03', 'consulta-0.05', 'accesible').pasos[1]!)).toEqual({
      flecha: 'izquierda',
      referencia: 'rampa',
    });
    expect(pictogramaPaso(guia('P0-03', 'consulta-0.05', 'estandar').pasos[0]!)).toEqual({
      flecha: 'recto',
      referencia: 'escalones',
    });
  });
});
