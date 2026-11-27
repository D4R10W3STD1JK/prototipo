// Flechas y pictogramas provisionales, dibujados en SVG.
//
// Siguen el estilo de los símbolos de información pública (ISO 7001): silueta
// maciza, sin detalles. Para el piloto se sustituirán por pictogramas de
// ARASAAC (CC BY-NC-SA) validados con usuarios; la clave de cada pictograma
// ya viene del núcleo (`pictogramaPaso`), así que solo cambia este archivo.

import type { ClavePictograma, Flecha as TipoFlecha } from '@orientacion/shared';

interface PropsIcono {
  tamano: number;
  color?: string;
  titulo?: string;
}

const base = (tamano: number, titulo: string | undefined) => ({
  width: tamano,
  height: tamano,
  viewBox: '0 0 100 100',
  role: titulo ? ('img' as const) : undefined,
  'aria-label': titulo,
  'aria-hidden': titulo ? undefined : true,
});

/** Flecha recta hacia arriba; las demás direcciones se dibujan a partir de trazos. */
const FLECHA_RECTA = 'M50 6 L88 46 H63 V94 H37 V46 H12 Z';

export function Flecha({ tipo, tamano, color = 'currentColor', titulo }: PropsIcono & { tipo: TipoFlecha }) {
  const trazo = { fill: 'none', stroke: color, 'stroke-width': 18, 'stroke-linejoin': 'round' as const };
  switch (tipo) {
    case 'recto':
      return (
        <svg {...base(tamano, titulo)}>
          <path d={FLECHA_RECTA} fill={color} />
        </svg>
      );
    case 'subir':
    case 'bajar':
      return (
        <svg {...base(tamano, titulo)}>
          <g transform={tipo === 'bajar' ? 'rotate(180 50 50)' : undefined}>
            <path d="M50 4 L84 40 H62 V78 H38 V40 H16 Z" fill={color} />
          </g>
          <rect x="14" y={tipo === 'bajar' ? 4 : 86} width="72" height="10" rx="3" fill={color} />
        </svg>
      );
    case 'derecha':
    case 'izquierda':
      return (
        <svg {...base(tamano, titulo)}>
          <g transform={tipo === 'izquierda' ? 'translate(100 0) scale(-1 1)' : undefined}>
            <path d="M30 96 V58 Q30 36 52 36 H66" {...trazo} />
            <path d="M62 10 L94 36 L62 62 Z" fill={color} />
          </g>
        </svg>
      );
    case 'ligeramente_derecha':
    case 'ligeramente_izquierda':
      return (
        <svg {...base(tamano, titulo)}>
          <g transform={tipo === 'ligeramente_izquierda' ? 'translate(100 0) scale(-1 1)' : undefined}>
            <path d="M36 96 V64 L62 38" {...trazo} />
            <path d="M48 20 L84 16 L80 52 Z" fill={color} />
          </g>
        </svg>
      );
    case 'atras':
      return (
        <svg {...base(tamano, titulo)}>
          <path d="M70 96 V44 Q70 18 46 18 Q24 18 24 44 V58" {...trazo} />
          <path d="M4 54 L24 88 L44 54 Z" fill={color} />
        </svg>
      );
    case 'llegada':
      return (
        <svg {...base(tamano, titulo)}>
          <path d="M50 96 C34 72 18 58 18 38 A32 32 0 0 1 82 38 C82 58 66 72 50 96 Z" fill={color} />
          <path d="M35 38 L46 49 L66 28" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      );
  }
}

export function Pictograma({ clave, tamano, color = 'currentColor', titulo }: PropsIcono & { clave: ClavePictograma }) {
  const linea = { fill: 'none', stroke: color, 'stroke-width': 7, 'stroke-linejoin': 'round' as const, 'stroke-linecap': 'round' as const };
  const contenido = (() => {
    switch (clave) {
      case 'ascensor':
        return (
          <>
            <rect x="14" y="8" width="72" height="84" rx="8" {...linea} />
            <path d="M50 20 L66 40 H34 Z" fill={color} />
            <path d="M50 80 L66 60 H34 Z" fill={color} />
          </>
        );
      case 'escalera':
      case 'escalones':
        return <path d="M8 88 H30 V68 H50 V48 H70 V28 H92" {...linea} stroke-width="9" />;
      case 'rampa':
        // Cuña de la rampa con el símbolo de silla de ruedas encima.
        return (
          <>
            <path d="M4 94 L96 58 V94 Z" fill={color} />
            <circle cx="40" cy="10" r="7" fill={color} />
            <path d="M40 20 V40 H58 L66 58" {...linea} stroke-width="7" />
            <path d="M30 32 A16 16 0 1 0 56 50" {...linea} stroke-width="6" />
          </>
        );
      case 'aseo':
      case 'aseos':
        return (
          <text x="50" y="68" text-anchor="middle" font-size="48" font-weight="700" fill={color} font-family="system-ui, sans-serif">
            WC
          </text>
        );
      case 'cafeteria':
        return (
          <>
            <path d="M16 36 H70 V62 Q70 84 48 84 H38 Q16 84 16 62 Z" fill={color} />
            <path d="M70 44 H78 Q90 44 90 56 Q90 68 76 68 H70" {...linea} />
            <path d="M32 12 Q38 20 32 28 M48 12 Q54 20 48 28" {...linea} stroke-width="5" />
          </>
        );
      case 'salida':
      case 'entrada':
        return (
          <>
            <path d="M14 8 H60 V92 H14 Z" {...linea} />
            <path d="M44 50 H90 M76 34 L92 50 L76 66" {...linea} stroke-width="9" />
          </>
        );
      case 'admision':
        return (
          <>
            <circle cx="50" cy="24" r="12" fill={color} />
            <path d="M30 60 Q30 40 50 40 Q70 40 70 60 Z" fill={color} />
            <rect x="8" y="62" width="84" height="12" rx="3" fill={color} />
            <rect x="16" y="74" width="10" height="18" fill={color} />
            <rect x="74" y="74" width="10" height="18" fill={color} />
          </>
        );
      case 'sala_espera':
        return (
          <path d="M28 12 V58 H72 V90 M28 58 V90 M28 58 H20 M22 40 H72" {...linea} stroke-width="9" />
        );
      case 'pantalla':
        return (
          <>
            <rect x="18" y="8" width="64" height="44" rx="6" fill={color} />
            <text x="50" y="42" text-anchor="middle" font-size="34" font-weight="700" fill="#fff" font-family="Georgia, serif">
              i
            </text>
            <rect x="44" y="52" width="12" height="32" fill={color} />
            <rect x="24" y="84" width="52" height="8" rx="3" fill={color} />
          </>
        );
      case 'consulta':
      case 'servicio':
      case 'radiologia':
        return (
          <>
            <rect x="22" y="6" width="56" height="88" rx="3" {...linea} />
            <circle cx="64" cy="52" r="5" fill={color} />
          </>
        );
    }
  })();
  return <svg {...base(tamano, titulo)}>{contenido}</svg>;
}
