// Mapa "usted está aquí" orientado hacia donde mira la persona: lo que está
// delante en el mapa está delante en la realidad. Muestra solo la planta de la
// pantalla, el tramo que hay que recorrer y su final.

import type { Destino, Hospital, Nodo, Pantalla, Recinto } from '@orientacion/shared';

interface Props {
  hospital: Hospital;
  pantalla: Pantalla;
  /** Nodos del tramo que da esta pantalla. */
  tramo: Nodo[];
  /** Recinto que hay que resaltar (la sala de destino), si está en esta planta. */
  recintoDestino: string | null;
  textoUstedEstaAqui: string;
  /** Nombre traducido de un destino que no es una consulta (aseos, cafetería…). */
  nombreDestino: (d: Destino) => string;
  ancho: number;
  alto: number;
}

/** Margen alrededor del tramo, en metros. */
const MARGEN = 7;
/** Lado mínimo de la vista, en metros: "zoom medio" aunque el tramo sea corto. */
const VISTA_MINIMA = 26;

const COLOR = {
  fondo: '#ffffff',
  pasillo: '#e9ebee',
  sala: '#f6f7f8',
  borde: '#b8bdc4',
  texto: '#4a5058',
  ruta: '#0047ab',
  destino: '#0047ab',
  usted: '#111111',
};

export function Mapa(p: Props) {
  const usted = p.hospital.nodos.find((n) => n.id === p.pantalla.nodo)!;
  const planta = usted.planta;

  // Ejes de la vista: "delante" es la orientación de la pantalla.
  const rad = (p.pantalla.orientacion * Math.PI) / 180;
  const delante = { x: Math.sin(rad), y: Math.cos(rad) };
  const derecha = { x: Math.cos(rad), y: -Math.sin(rad) };
  /** Del plano (metros, y al norte) a la vista (metros, y hacia abajo, usted en 0,0). */
  const vista = (x: number, y: number) => {
    const dx = x - usted.x;
    const dy = y - usted.y;
    return { x: dx * derecha.x + dy * derecha.y, y: -(dx * delante.x + dy * delante.y) };
  };

  // Parte del tramo en esta planta (hasta el ascensor o la escalera si cambia de planta).
  const enPlanta: Nodo[] = [];
  for (const n of p.tramo) {
    if (n.planta !== planta) break;
    enPlanta.push(n);
  }
  const puntos = enPlanta.map((n) => vista(n.x, n.y));
  const final = puntos[puntos.length - 1]!;

  // Encuadre: el tramo y la posición propia, con margen y un tamaño mínimo.
  const xs = [0, ...puntos.map((q) => q.x)];
  const ys = [0, ...puntos.map((q) => q.y)];
  let minX = Math.min(...xs) - MARGEN;
  let maxX = Math.max(...xs) + MARGEN;
  let minY = Math.min(...ys) - MARGEN;
  let maxY = Math.max(...ys) + MARGEN;
  const proporcion = p.ancho / p.alto;
  let w = Math.max(maxX - minX, VISTA_MINIMA);
  let h = Math.max(maxY - minY, VISTA_MINIMA / proporcion);
  if (w / h > proporcion) h = w / proporcion;
  else w = h * proporcion;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  minX = cx - w / 2;
  minY = cy - h / 2;

  const poligono = (r: Recinto) =>
    [
      vista(r.x, r.y),
      vista(r.x + r.ancho, r.y),
      vista(r.x + r.ancho, r.y + r.alto),
      vista(r.x, r.y + r.alto),
    ]
      .map((q) => `${q.x},${q.y}`)
      .join(' ');

  const recintos = p.hospital.recintos.filter((r) => r.planta === planta);
  // Tamaños en metros de vista: 1 m ≈ ancho / w píxeles.
  const px = w / p.ancho;
  const letra = 26 * px;

  return (
    <svg
      width={p.ancho}
      height={p.alto}
      viewBox={`${minX} ${minY} ${w} ${h}`}
      role="img"
      aria-label={p.textoUstedEstaAqui}
      style={{ background: COLOR.fondo }}
    >
      {recintos
        .filter((r) => r.tipo === 'pasillo' || r.tipo === 'vestibulo')
        .map((r) => (
          <polygon key={r.id} points={poligono(r)} fill={COLOR.pasillo} />
        ))}
      {recintos
        .filter((r) => r.tipo !== 'pasillo' && r.tipo !== 'vestibulo')
        .map((r) => {
          const esDestino = r.id === p.recintoDestino;
          const d = r.destino ? p.hospital.destinos.find((x) => x.id === r.destino) : undefined;
          const etiqueta = d ? (d.tipo === 'consulta' ? d.codigo : p.nombreDestino(d)) : r.etiqueta;
          const c = vista(r.x + r.ancho / 2, r.y + r.alto / 2);
          return (
            <g key={r.id}>
              <polygon
                points={poligono(r)}
                fill={esDestino ? '#dbe7f7' : COLOR.sala}
                stroke={esDestino ? COLOR.destino : COLOR.borde}
                stroke-width={(esDestino ? 4 : 2) * px}
              />
              {etiqueta && (
                <text
                  x={c.x}
                  y={c.y + (esDestino ? letra * 1.5 : letra / 3)}
                  text-anchor="middle"
                  font-size={esDestino ? letra * 1.3 : letra}
                  stroke="#fff"
                  stroke-width={esDestino ? 8 * px : 0}
                  paint-order="stroke"
                  font-weight={esDestino ? 700 : 500}
                  fill={esDestino ? COLOR.destino : COLOR.texto}
                >
                  {etiqueta}
                </text>
              )}
            </g>
          );
        })}

      {/* Tramo a recorrer */}
      <polyline
        points={['0,0', ...puntos.map((q) => `${q.x},${q.y}`)].join(' ')}
        fill="none"
        stroke={COLOR.ruta}
        stroke-width={16 * px}
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      {/* Final del tramo (si es una sala resaltada, la propia sala hace de marca) */}
      {p.recintoDestino === null && (
        <g transform={`translate(${final.x} ${final.y})`}>
          <circle r={30 * px} fill={COLOR.ruta} />
          <circle r={12 * px} fill="#fff" />
        </g>
      )}
      {/* Usted está aquí: punto con cono de visión hacia delante */}
      <path
        d={`M0 0 L${-70 * px} ${-130 * px} A ${150 * px} ${150 * px} 0 0 1 ${70 * px} ${-130 * px} Z`}
        fill={COLOR.usted}
        opacity={0.12}
      />
      <circle r={26 * px} fill={COLOR.usted} stroke="#fff" stroke-width={6 * px} />
      <text x={0} y={70 * px} text-anchor="middle" font-size={28 * px} font-weight={700} fill={COLOR.usted}>
        {p.textoUstedEstaAqui}
      </text>
    </svg>
  );
}
