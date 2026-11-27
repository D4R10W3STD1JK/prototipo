// Hospital ficticio de dos plantas para el prototipo.
//
// Planta 0 (baja): entrada al oeste, admisión, pasillo principal este-oeste,
// núcleo de ascensor y escalera en el centro, cafetería, aseos, cuatro
// consultas y, al este, la zona de radiología tras unos escalones, con una
// rampa como alternativa accesible.
//
// Planta 1: el mismo núcleo de ascensor y escalera, pasillo este-oeste con
// siete consultas y aseos.
//
//   y (norte)
//   ^
//   |   0.01  0.03  [asc][esc] cafe            0.05
//   |  ===================================  ·escalones·  ===
//   |   0.02  0.04             aseos     \__ rampa ____/
//   +------------------------------------------------------> x (este)

import type { Destino, Hospital, Nodo, Pantalla, Recinto, Tramo } from './tipos.ts';

const PASILLO = 2.4;
const PUERTA = 0.9;

const nodos: Nodo[] = [
  // --- Planta 0 ---------------------------------------------------------
  { id: '0-entrada', planta: 0, x: 0, y: 10, referencia: 'entrada' },
  { id: '0-admision', planta: 0, x: 6, y: 10, referencia: 'admision' },
  { id: '0-mostrador', planta: 0, x: 6, y: 6 },
  { id: '0-c14', planta: 0, x: 14, y: 10 },
  { id: '0-c22', planta: 0, x: 22, y: 10 },
  { id: '0-vestibulo', planta: 0, x: 30, y: 10, referencia: 'ascensor' },
  { id: '0-ascensor', planta: 0, x: 30, y: 14, referencia: 'ascensor' },
  { id: '0-escalera', planta: 0, x: 34, y: 14, referencia: 'escalera' },
  { id: '0-c38', planta: 0, x: 38, y: 10 },
  { id: '0-c46', planta: 0, x: 46, y: 10 },
  { id: '0-escalones', planta: 0, x: 50, y: 10 },
  { id: '0-rampa-inicio', planta: 0, x: 46, y: 4, referencia: 'rampa' },
  { id: '0-rampa-fin', planta: 0, x: 56, y: 4 },
  { id: '0-radiologia', planta: 0, x: 56, y: 10, referencia: 'radiologia' },
  { id: '0-cafeteria', planta: 0, x: 38, y: 14 },
  { id: '0-aseos', planta: 0, x: 38, y: 6 },
  { id: '0-0.01', planta: 0, x: 14, y: 14 },
  { id: '0-0.02', planta: 0, x: 14, y: 6 },
  { id: '0-0.03', planta: 0, x: 22, y: 14 },
  { id: '0-0.04', planta: 0, x: 22, y: 6 },
  { id: '0-0.05', planta: 0, x: 56, y: 14 },

  // --- Planta 1 ---------------------------------------------------------
  // Sin referencia: quien llega aquí suele salir del ascensor, y "hasta los
  // ascensores" le mandaría de vuelta.
  { id: '1-vestibulo', planta: 1, x: 30, y: 10 },
  { id: '1-ascensor', planta: 1, x: 30, y: 14, referencia: 'ascensor' },
  { id: '1-escalera', planta: 1, x: 34, y: 14, referencia: 'escalera' },
  { id: '1-c14', planta: 1, x: 14, y: 10 },
  { id: '1-c22', planta: 1, x: 22, y: 10 },
  { id: '1-c38', planta: 1, x: 38, y: 10 },
  { id: '1-c46', planta: 1, x: 46, y: 10 },
  { id: '1-espera', planta: 1, x: 50, y: 10, referencia: 'sala_espera' },
  { id: '1-1.01', planta: 1, x: 14, y: 14 },
  { id: '1-1.02', planta: 1, x: 14, y: 6 },
  { id: '1-1.03', planta: 1, x: 22, y: 14 },
  { id: '1-1.04', planta: 1, x: 22, y: 6 },
  { id: '1-1.05', planta: 1, x: 38, y: 14 },
  { id: '1-1.06', planta: 1, x: 38, y: 6 },
  { id: '1-1.07', planta: 1, x: 46, y: 14 },
  { id: '1-aseos', planta: 1, x: 46, y: 6 },
];

const pasillo = (a: string, b: string, extra: Partial<Tramo> = {}): Tramo => ({
  a,
  b,
  tipo: 'pasillo',
  ancho: PASILLO,
  ...extra,
});

const puerta = (a: string, b: string, extra: Partial<Tramo> = {}): Tramo => ({
  a,
  b,
  tipo: 'puerta',
  ancho: PUERTA,
  ...extra,
});

const tramos: Tramo[] = [
  // --- Planta 0: pasillo principal, con guía podotáctil hasta el ascensor
  pasillo('0-entrada', '0-admision', { podotactil: true }),
  pasillo('0-admision', '0-c14', { podotactil: true }),
  pasillo('0-c14', '0-c22', { podotactil: true }),
  pasillo('0-c22', '0-vestibulo', { podotactil: true, asientos: true }),
  pasillo('0-vestibulo', '0-c38'),
  pasillo('0-c38', '0-c46'),
  pasillo('0-vestibulo', '0-ascensor', { podotactil: true }),
  pasillo('0-vestibulo', '0-escalera'),

  // Zona de radiología: escalones directos o rampa accesible más larga.
  { a: '0-c46', b: '0-escalones', tipo: 'escalones', ancho: PASILLO },
  pasillo('0-escalones', '0-radiologia'),
  pasillo('0-c46', '0-rampa-inicio'),
  { a: '0-rampa-inicio', b: '0-rampa-fin', tipo: 'rampa', ancho: 1.5, pendiente: 0.06 },
  pasillo('0-rampa-fin', '0-radiologia'),

  // Puertas de salas, planta 0.
  puerta('0-admision', '0-mostrador', { ancho: 2 }),
  puerta('0-c14', '0-0.01'),
  puerta('0-c14', '0-0.02'),
  puerta('0-c22', '0-0.03'),
  puerta('0-c22', '0-0.04'),
  puerta('0-c38', '0-cafeteria', { ancho: 1.6, puertaPesada: true }),
  puerta('0-c38', '0-aseos'),
  puerta('0-radiologia', '0-0.05'),

  // --- Comunicación vertical. `longitud` = coste equivalente en metros.
  { a: '0-ascensor', b: '1-ascensor', tipo: 'ascensor', ancho: 1.1, nombre: 'A', longitud: 20 },
  { a: '0-escalera', b: '1-escalera', tipo: 'escalera', ancho: 1.4, longitud: 12 },

  // --- Planta 1
  pasillo('1-vestibulo', '1-ascensor', { podotactil: true }),
  pasillo('1-vestibulo', '1-escalera'),
  pasillo('1-vestibulo', '1-c22', { podotactil: true }),
  pasillo('1-c22', '1-c14', { podotactil: true }),
  pasillo('1-vestibulo', '1-c38', { podotactil: true, asientos: true }),
  pasillo('1-c38', '1-c46', { podotactil: true }),
  pasillo('1-c46', '1-espera', { asientos: true }),
  puerta('1-c14', '1-1.01'),
  puerta('1-c14', '1-1.02'),
  puerta('1-c22', '1-1.03'),
  puerta('1-c22', '1-1.04'),
  puerta('1-c38', '1-1.05'),
  puerta('1-c38', '1-1.06'),
  puerta('1-c46', '1-1.07'),
  puerta('1-c46', '1-aseos'),
];

const pantallas: Pantalla[] = [
  // Junto a admisión, mirando hacia el interior (este).
  { id: 'P0-01', nodo: '0-admision', orientacion: 90 },
  // Vestíbulo de planta 0, mirando hacia los ascensores (norte).
  { id: 'P0-02', nodo: '0-vestibulo', orientacion: 0 },
  // Antes de la zona de radiología, mirando al este.
  { id: 'P0-03', nodo: '0-c46', orientacion: 90 },
  // Vestíbulo de planta 1, de frente al salir del ascensor (sur).
  { id: 'P1-01', nodo: '1-vestibulo', orientacion: 180 },
];

const consulta = (codigo: string, planta: number): Destino => ({
  id: `consulta-${codigo}`,
  nodo: `${planta}-${codigo}`,
  tipo: 'consulta',
  codigo,
  publico: false,
});

const destinos: Destino[] = [
  consulta('0.01', 0),
  consulta('0.02', 0),
  consulta('0.03', 0),
  consulta('0.04', 0),
  consulta('0.05', 0),
  consulta('1.01', 1),
  consulta('1.02', 1),
  consulta('1.03', 1),
  consulta('1.04', 1),
  consulta('1.05', 1),
  consulta('1.06', 1),
  consulta('1.07', 1),
  { id: 'admision', nodo: '0-mostrador', tipo: 'admision', codigo: 'Admisión', publico: true },
  { id: 'cafeteria', nodo: '0-cafeteria', tipo: 'cafeteria', codigo: 'Cafetería', publico: true },
  { id: 'aseos-0', nodo: '0-aseos', tipo: 'aseo', codigo: 'Aseos', publico: true },
  { id: 'aseos-1', nodo: '1-aseos', tipo: 'aseo', codigo: 'Aseos', publico: true },
  { id: 'salida', nodo: '0-entrada', tipo: 'salida', codigo: 'Salida', publico: true },
];

// Recintos para dibujar el plano (rectángulos en metros). Las salas de 4 m de
// ancho quedan centradas en el nodo de su puerta, al norte o al sur del pasillo.
const sala = (id: string, planta: number, x: number, norte: boolean, destino: string): Recinto => ({
  id,
  planta,
  tipo: 'sala',
  x: x - 2,
  y: norte ? 12 : 3,
  ancho: 4,
  alto: 5,
  destino,
});

const recintos: Recinto[] = [
  // Planta 0
  { id: '0-pasillo', planta: 0, tipo: 'pasillo', x: 0, y: 8, ancho: 48, alto: 4 },
  { id: '0-pasillo-radiologia', planta: 0, tipo: 'pasillo', x: 48, y: 8, ancho: 10, alto: 4 },
  { id: '0-pasillo-rampa', planta: 0, tipo: 'pasillo', x: 44, y: 2, ancho: 14, alto: 4 },
  { id: '0-bajada-rampa', planta: 0, tipo: 'pasillo', x: 44, y: 6, ancho: 4, alto: 2 },
  { id: '0-nucleo-ascensor', planta: 0, tipo: 'nucleo', x: 28, y: 12, ancho: 4, alto: 4, etiqueta: 'A' },
  { id: '0-nucleo-escalera', planta: 0, tipo: 'nucleo', x: 32, y: 12, ancho: 4, alto: 4 },
  { id: '0-admision', planta: 0, tipo: 'sala', x: 3, y: 2, ancho: 6, alto: 5, destino: 'admision' },
  sala('0-sala-0.01', 0, 14, true, 'consulta-0.01'),
  sala('0-sala-0.02', 0, 14, false, 'consulta-0.02'),
  sala('0-sala-0.03', 0, 22, true, 'consulta-0.03'),
  sala('0-sala-0.04', 0, 22, false, 'consulta-0.04'),
  sala('0-cafeteria', 0, 38, true, 'cafeteria'),
  { ...sala('0-aseos', 0, 38, false, 'aseos-0'), tipo: 'aseo' },
  sala('0-sala-0.05', 0, 56, true, 'consulta-0.05'),

  // Planta 1
  { id: '1-pasillo', planta: 1, tipo: 'pasillo', x: 12, y: 8, ancho: 40, alto: 4 },
  { id: '1-nucleo-ascensor', planta: 1, tipo: 'nucleo', x: 28, y: 12, ancho: 4, alto: 4, etiqueta: 'A' },
  { id: '1-nucleo-escalera', planta: 1, tipo: 'nucleo', x: 32, y: 12, ancho: 4, alto: 4 },
  sala('1-sala-1.01', 1, 14, true, 'consulta-1.01'),
  sala('1-sala-1.02', 1, 14, false, 'consulta-1.02'),
  sala('1-sala-1.03', 1, 22, true, 'consulta-1.03'),
  sala('1-sala-1.04', 1, 22, false, 'consulta-1.04'),
  sala('1-sala-1.05', 1, 38, true, 'consulta-1.05'),
  sala('1-sala-1.06', 1, 38, false, 'consulta-1.06'),
  sala('1-sala-1.07', 1, 46, true, 'consulta-1.07'),
  { ...sala('1-aseos', 1, 46, false, 'aseos-1'), tipo: 'aseo' },
];

export const hospitalFicticio: Hospital = {
  nombre: 'Hospital ficticio (prototipo)',
  plantas: [0, 1],
  nodos,
  tramos,
  pantallas,
  destinos,
  recintos,
};
