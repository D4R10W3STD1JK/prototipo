// Vista del plano completo, solo para presentaciones (no va en la pantalla).
//
// Muestra las dos plantas con todas las salas, las pantallas de orientación y
// hacia dónde miran, la guía podotáctil, escalones, rampa y ascensor. Al
// elegir origen, destino y perfil, dibuja la ruta completa partida en los
// tramos que da cada pantalla, con el texto de cada uno.

import {
  hospitalFicticio as H,
  Planificador,
  textoPaso,
  type Guia,
  type Idioma,
  type Nodo,
  type Perfil,
  type Recinto,
} from '@orientacion/shared';
import { useMemo, useState } from 'preact/hooks';
import { textosUI } from './textos-ui.ts';

const ESCALA = 26; // píxeles por metro
const MARGEN = 1.5; // metros alrededor de cada planta
const COLORES_TRAMO = ['#0047ab', '#c2410c', '#15803d', '#7e22ce', '#be123c'];

const PERFILES: { id: Perfil; nombre: string }[] = [
  { id: 'estandar', nombre: 'Estándar' },
  { id: 'accesible', nombre: 'Accesible (silla de ruedas)' },
  { id: 'menor_esfuerzo', nombre: 'Menor esfuerzo' },
  { id: 'visual', nombre: 'Visual' },
];

const planificador = new Planificador(H);

/** Encadena las pantallas desde el origen hasta el destino. */
function tramosDeRuta(origen: string, destino: string, perfil: Perfil): Guia[] | string {
  const guias: Guia[] = [];
  let actual = origen;
  for (let i = 0; i < 10; i++) {
    const r = planificador.guiar(actual, destino, perfil);
    if (!r.ok) return r.motivo === 'sin_ruta' ? 'No hay ruta con este perfil.' : r.motivo;
    guias.push(r.guia);
    if (r.guia.hasta.tipo === 'destino') return guias;
    actual = r.guia.hasta.pantalla.id;
  }
  return 'La ruta no termina (revisar datos).';
}

const limites = (() => {
  const xs = H.recintos.flatMap((r) => [r.x, r.x + r.ancho]);
  const ys = H.recintos.flatMap((r) => [r.y, r.y + r.alto]);
  return {
    minX: Math.min(...xs) - MARGEN,
    maxX: Math.max(...xs) + MARGEN,
    minY: Math.min(...ys) - MARGEN,
    maxY: Math.max(...ys) + MARGEN,
  };
})();
const ANCHO = (limites.maxX - limites.minX) * ESCALA;
const ALTO_PLANTA = (limites.maxY - limites.minY) * ESCALA;

const px = (x: number) => (x - limites.minX) * ESCALA;
const py = (y: number) => (limites.maxY - y) * ESCALA;

export function Plano() {
  const [origen, setOrigen] = useState('P0-01');
  const [destino, setDestino] = useState('consulta-1.03');
  const [perfil, setPerfil] = useState<Perfil>('accesible');
  const [idioma, setIdioma] = useState<Idioma>('es');
  const [grafo, setGrafo] = useState(false);
  const t = textosUI[idioma];

  const resultado = useMemo(() => tramosDeRuta(origen, destino, perfil), [origen, destino, perfil]);
  const guias = typeof resultado === 'string' ? [] : resultado;
  const plantas = [...H.plantas].sort((a, b) => b - a); // planta alta arriba

  return (
    <div class="plano">
      <header class="plano-cabecera">
        <h1>Plano del hospital ficticio</h1>
        <div class="plano-controles">
          <label>
            Pantalla de origen
            <select value={origen} onChange={(e) => setOrigen(e.currentTarget.value)}>
              {H.pantallas.map((p) => (
                <option value={p.id}>{p.id}</option>
              ))}
            </select>
          </label>
          <label>
            Destino
            <select value={destino} onChange={(e) => setDestino(e.currentTarget.value)}>
              {H.destinos.map((d) => (
                <option value={d.id}>{t.nombreDestino(d)}{d.tipo === 'aseo' ? ` (${t.planta(nodoDe(d.nodo).planta)})` : ''}</option>
              ))}
            </select>
          </label>
          <label>
            Perfil
            <select value={perfil} onChange={(e) => setPerfil(e.currentTarget.value as Perfil)}>
              {PERFILES.map((p) => (
                <option value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </label>
          <label>
            Idioma
            <select value={idioma} onChange={(e) => setIdioma(e.currentTarget.value as Idioma)}>
              <option value="es">Castellano</option>
              <option value="va">Valencià</option>
              <option value="en">English</option>
            </select>
          </label>
          <label class="plano-check">
            <input type="checkbox" checked={grafo} onChange={(e) => setGrafo(e.currentTarget.checked)} />
            Mostrar grafo de rutas
          </label>
        </div>
      </header>

      <div class="plano-cuerpo">
        <div class="plano-plantas">
          {plantas.map((planta) => (
            <figure class="plano-planta">
              <figcaption>{textosUI.es.planta(planta)}</figcaption>
              <PlantaSVG planta={planta} guias={guias} mostrarGrafo={grafo} />
            </figure>
          ))}
          <Leyenda />
        </div>

        <aside class="plano-tramos">
          <h2>Qué dice cada pantalla</h2>
          {typeof resultado === 'string' ? (
            <p class="plano-aviso">{resultado}</p>
          ) : (
            <ol>
              {guias.map((g, i) => (
                <li style={{ borderColor: COLORES_TRAMO[i % COLORES_TRAMO.length] }}>
                  <h3>
                    <span class="plano-num" style={{ background: COLORES_TRAMO[i % COLORES_TRAMO.length] }}>
                      {i + 1}
                    </span>
                    {g.pantalla.id} → {g.hasta.tipo === 'pantalla' ? g.hasta.pantalla.id : t.nombreDestino(g.destino)}
                  </h3>
                  {g.pasos.map((p) => (
                    <p>{textoPaso(p, idioma)}</p>
                  ))}
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </div>
  );
}

const nodoDe = (id: string): Nodo => H.nodos.find((n) => n.id === id)!;

function etiquetaRecinto(r: Recinto): string | undefined {
  if (r.destino) {
    const d = H.destinos.find((x) => x.id === r.destino)!;
    return d.tipo === 'consulta' ? d.codigo : textosUI.es.nombreDestino(d);
  }
  if (r.tipo === 'nucleo') return r.etiqueta ? `Ascensor ${r.etiqueta}` : 'Escalera';
  return r.etiqueta;
}

function PlantaSVG({ planta, guias, mostrarGrafo }: { planta: number; guias: Guia[]; mostrarGrafo: boolean }) {
  const recintos = H.recintos.filter((r) => r.planta === planta);
  const tramos = H.tramos.filter((t) => nodoDe(t.a).planta === planta && nodoDe(t.b).planta === planta);
  const destinoFinal = guias.at(-1)?.destino.id;

  return (
    <svg width="100%" viewBox={`0 0 ${ANCHO} ${ALTO_PLANTA}`} role="img" aria-label={textosUI.es.planta(planta)}>
      <defs>
        <pattern id={`escalones-${planta}`} width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#fde68a" />
          <path d="M0 0 V10" stroke="#92400e" stroke-width="3" />
        </pattern>
      </defs>
      <rect width={ANCHO} height={ALTO_PLANTA} fill="#fff" />

      {recintos
        .filter((r) => r.tipo === 'pasillo')
        .map((r) => (
          <rect x={px(r.x)} y={py(r.y + r.alto)} width={r.ancho * ESCALA} height={r.alto * ESCALA} fill="#e9ebee" />
        ))}
      {recintos
        .filter((r) => r.tipo !== 'pasillo')
        .map((r) => {
          const esDestino = r.destino === destinoFinal;
          const nucleo = r.tipo === 'nucleo';
          return (
            <g>
              <rect
                x={px(r.x)}
                y={py(r.y + r.alto)}
                width={r.ancho * ESCALA}
                height={r.alto * ESCALA}
                fill={esDestino ? '#dbe7f7' : nucleo ? '#eef2f7' : '#fafafa'}
                stroke={esDestino ? '#0047ab' : '#9aa1aa'}
                stroke-width={esDestino ? 4 : 1.5}
              />
              <text
                x={px(r.x + r.ancho / 2)}
                y={nucleo ? py(r.y + r.alto) + 20 : py(r.y + r.alto / 2) + 6}
                text-anchor="middle"
                font-size={nucleo ? 14 : 17}
                font-weight={esDestino ? 700 : 500}
                fill={esDestino ? '#0047ab' : '#374151'}
              >
                {etiquetaRecinto(r)}
              </text>
            </g>
          );
        })}

      {/* Escalones, rampa y guía podotáctil */}
      {tramos.map((t) => {
        const a = nodoDe(t.a);
        const b = nodoDe(t.b);
        if (t.tipo === 'escalones') {
          const x = Math.min(a.x, b.x);
          return (
            <g>
              <rect x={px(x + 1)} y={py(a.y + 2)} width={(Math.abs(b.x - a.x) - 2) * ESCALA} height={4 * ESCALA} fill={`url(#escalones-${planta})`} />
              <text x={px((a.x + b.x) / 2)} y={py(a.y + 2) - 6} text-anchor="middle" font-size="14" font-weight="700" fill="#92400e">
                Escalones
              </text>
            </g>
          );
        }
        if (t.tipo === 'rampa') {
          return (
            <text x={px((a.x + b.x) / 2)} y={py(a.y) + 5} text-anchor="middle" font-size="15" font-weight="700" fill="#15803d">
              Rampa {Math.round((t.pendiente ?? 0) * 100)} %
            </text>
          );
        }
        if (t.podotactil) {
          return <line x1={px(a.x)} y1={py(a.y) + 14} x2={px(b.x)} y2={py(b.y) + 14} stroke="#eab308" stroke-width="5" stroke-dasharray="2 6" stroke-linecap="round" />;
        }
        return null;
      })}

      {mostrarGrafo && (
        <g>
          {tramos.map((t) => (
            <line x1={px(nodoDe(t.a).x)} y1={py(nodoDe(t.a).y)} x2={px(nodoDe(t.b).x)} y2={py(nodoDe(t.b).y)} stroke="#64748b" stroke-width="1.5" />
          ))}
          {H.nodos
            .filter((n) => n.planta === planta)
            .map((n) => (
              <circle cx={px(n.x)} cy={py(n.y)} r="4" fill="#64748b" />
            ))}
        </g>
      )}

      {/* Ruta, un color por tramo */}
      {guias.map((g, i) => {
        const color = COLORES_TRAMO[i % COLORES_TRAMO.length];
        const puntos = g.rutaTramo.nodos.filter((n) => n.planta === planta);
        if (puntos.length < 2) return null;
        // Desplaza un poco cada tramo para que no se tapen si comparten pasillo.
        const d = (i % 2 === 0 ? -1 : 1) * 3;
        return (
          <polyline
            points={puntos.map((n) => `${px(n.x) + d},${py(n.y) + d}`).join(' ')}
            fill="none"
            stroke={color}
            stroke-width="7"
            stroke-linecap="round"
            stroke-linejoin="round"
            opacity="0.9"
          />
        );
      })}

      {/* Pantallas de orientación con su orientación */}
      {H.pantallas
        .filter((p) => nodoDe(p.nodo).planta === planta)
        .map((p) => {
          const n = nodoDe(p.nodo);
          const indice = guias.findIndex((g) => g.pantalla.id === p.id);
          const color = indice >= 0 ? COLORES_TRAMO[indice % COLORES_TRAMO.length]! : '#1f2933';
          // La etiqueta va al lado contrario del abanico para no taparlo.
          const rad = (p.orientacion * Math.PI) / 180;
          const ex = -Math.sin(rad) * 52;
          const ey = Math.cos(rad) * 34 - 4;
          return (
            <g transform={`translate(${px(n.x)} ${py(n.y)})`}>
              <g transform={`rotate(${p.orientacion})`}>
                <path d="M0 0 L-24 -60 A64 64 0 0 1 24 -60 Z" fill={color} opacity="0.35" />
              </g>
              <circle r="15" fill={color} stroke="#fff" stroke-width="3" />
              <text y="6" text-anchor="middle" font-size="18" font-weight="700" fill="#fff" font-family="Georgia, serif">
                i
              </text>
              <g transform={`translate(${ex} ${ey})`}>
                <rect x="-30" y="-11" width="60" height="22" rx="5" fill="#fff" stroke={color} stroke-width="2" />
                <text y="5" text-anchor="middle" font-size="14" font-weight="700" fill={color}>
                  {p.id}
                </text>
              </g>
            </g>
          );
        })}
    </svg>
  );
}

function Leyenda() {
  return (
    <ul class="plano-leyenda">
      <li>
        <span class="muestra" style={{ background: '#1f2933', borderRadius: '50%' }} /> Pantalla de orientación (el abanico indica hacia dónde mira la persona)
      </li>
      <li>
        <span class="muestra" style={{ background: 'repeating-linear-gradient(90deg,#eab308 0 3px,transparent 3px 9px)' }} /> Guía podotáctil
      </li>
      <li>
        <span class="muestra" style={{ background: 'repeating-linear-gradient(90deg,#92400e 0 3px,#fde68a 3px 10px)' }} /> Escalones (no accesible)
      </li>
      <li>
        <span class="muestra" style={{ background: '#0047ab' }} /> Ruta: un color por pantalla que guía
      </li>
    </ul>
  );
}
