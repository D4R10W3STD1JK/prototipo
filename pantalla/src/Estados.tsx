// Estados de la pantalla distintos de "Ruta": reposo, buscar un lugar, cambio
// de consulta, ayuda y avisos. Misma estructura en todos: cabecera, cuerpo y
// botones solo en la franja inferior.

import type { Ayuda, Destino, Hospital, Idioma, Pantalla } from '@orientacion/shared';
import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { Pictograma } from './iconos.tsx';
import { Mapa } from './Mapa.tsx';
import { IconoAltavoz, IconoAyuda } from './PantallaRuta.tsx';
import { ORDEN_IDIOMAS, textosUI } from './textos-ui.ts';
import { useNarrador } from './voz.ts';

interface Comun {
  hospital: Hospital;
  pantalla: Pantalla;
  idioma: Idioma;
}

function Marco(props: {
  idioma: Idioma;
  pantalla: Pantalla;
  cabecera: ComponentChildren;
  children: ComponentChildren;
  acciones: ComponentChildren;
  clase?: string;
}) {
  const t = textosUI[props.idioma];
  return (
    <div class={`pantalla ${props.clase ?? ''}`} lang={props.idioma === 'va' ? 'ca' : props.idioma}>
      <header class="cabecera">
        <div class="cabecera-titulo">{props.cabecera}</div>
        <div class="punto" aria-label={`${t.puntoInformacion} ${props.pantalla.id}`}>
          <span class="punto-i" aria-hidden="true">
            i
          </span>
          {props.pantalla.id}
        </div>
      </header>
      <main class="cuerpo-estado">{props.children}</main>
      <footer class="acciones">{props.acciones}</footer>
    </div>
  );
}

const BotonAyuda = ({ idioma, onClick }: { idioma: Idioma; onClick: () => void }) => (
  <button class="boton boton-ayuda" onClick={onClick}>
    <IconoAyuda />
    {textosUI[idioma].ayuda}
  </button>
);

const plantaDe = (h: Hospital, nodo: string) => h.nodos.find((n) => n.id === nodo)!.planta;

// --- Reposo ---------------------------------------------------------------

export function Reposo(
  p: Comun & { onIdioma: (i: Idioma) => void; onBuscar: () => void; onAyuda: () => void },
) {
  const t = textosUI[p.idioma];
  // En reposo no se habla: solo cuando alguien elige idioma o se acerca.
  return (
    <Marco
      idioma={p.idioma}
      pantalla={p.pantalla}
      cabecera={<span class="titulo-estado">{t.planta(plantaDe(p.hospital, p.pantalla.nodo))}</span>}
      acciones={
        <>
          {ORDEN_IDIOMAS.map((i) => (
            <button class="boton boton-idioma" aria-pressed={i === p.idioma} onClick={() => p.onIdioma(i)}>
              {textosUI[i].nombreIdioma}
            </button>
          ))}
          <button class="boton" onClick={p.onBuscar}>
            <IconoLupa />
            {t.buscarLugar}
          </button>
          <BotonAyuda idioma={p.idioma} onClick={p.onAyuda} />
        </>
      }
    >
      <div class="reposo">
        <section class="reposo-invitacion">
          <IconoTarjeta />
          <h1>{t.introduzcaTarjeta}</h1>
          <p>{t.leIndicaremos}</p>
          <div class="reposo-flecha" aria-hidden="true">
            <svg width="120" height="120" viewBox="0 0 100 100">
              <path d="M50 94 L88 54 H63 V6 H37 V54 H12 Z" fill="currentColor" />
            </svg>
          </div>
        </section>
        <section class="mapa" aria-hidden="true">
          <Mapa
            hospital={p.hospital}
            pantalla={p.pantalla}
            tramo={[p.hospital.nodos.find((n) => n.id === p.pantalla.nodo)!]}
            recintoDestino={null}
            textoUstedEstaAqui={t.ustedEstaAqui}
            nombreDestino={t.nombreDestino}
            ancho={800}
            alto={720}
          />
        </section>
      </div>
    </Marco>
  );
}

const IconoLupa = () => (
  <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" stroke-width="5" />
    <path d="M30 30 L43 43" stroke="currentColor" stroke-width="6" stroke-linecap="round" />
  </svg>
);

const IconoTarjeta = () => (
  <svg width="220" height="150" viewBox="0 0 220 150" aria-hidden="true" class="icono-tarjeta">
    <rect x="4" y="4" width="212" height="142" rx="16" fill="#fff" stroke="currentColor" stroke-width="8" />
    <rect x="28" y="44" width="44" height="34" rx="6" fill="currentColor" />
    <text x="120" y="70" font-size="34" font-weight="800" fill="currentColor" font-family="system-ui, sans-serif">
      SIP
    </text>
    <rect x="28" y="104" width="160" height="12" rx="4" fill="currentColor" opacity="0.4" />
  </svg>
);

// --- Buscar un lugar --------------------------------------------------------

export function Buscar(
  p: Comun & {
    sinEscaleras: boolean;
    onSinEscaleras: (v: boolean) => void;
    onElegir: (d: Destino) => void;
    onVolver: () => void;
    onAyuda: () => void;
  },
) {
  const t = textosUI[p.idioma];
  const planta = plantaDe(p.hospital, p.pantalla.nodo);
  // Un destino de cada tipo; de los repetidos (aseos), el de esta planta.
  const opciones: Destino[] = [];
  for (const d of p.hospital.destinos.filter((x) => x.publico)) {
    const i = opciones.findIndex((o) => o.tipo === d.tipo);
    if (i === -1) opciones.push(d);
    else if (plantaDe(p.hospital, d.nodo) === planta) opciones[i] = d;
  }
  useNarrador([t.dondeQuiereIr], p.idioma);
  return (
    <Marco
      idioma={p.idioma}
      pantalla={p.pantalla}
      cabecera={<span class="titulo-estado">{t.dondeQuiereIr}</span>}
      acciones={
        <>
          <button class="boton" onClick={p.onVolver}>
            {t.volver}
          </button>
          <button class="boton" aria-pressed={p.sinEscaleras} onClick={() => p.onSinEscaleras(!p.sinEscaleras)}>
            <Pictograma clave="rampa" tamano={48} />
            {t.sinEscaleras}
            <span class="interruptor" aria-hidden="true">
              {p.sinEscaleras ? '✓' : ''}
            </span>
          </button>
          <BotonAyuda idioma={p.idioma} onClick={p.onAyuda} />
        </>
      }
    >
      <div class="buscar">
        {opciones.map((d) => (
          <button class="lugar" onClick={() => p.onElegir(d)}>
            <Pictograma clave={d.tipo} tamano={140} />
            <span>{t.nombreDestino(d)}</span>
          </button>
        ))}
      </div>
    </Marco>
  );
}

// --- Cambio de consulta -------------------------------------------------------

/** Segundos antes de pasar solo a la ruta nueva. */
const ESPERA_CAMBIO = 12;

export function Cambio(p: Comun & { anterior: Destino; nuevo: Destino; onAceptar: () => void; onAyuda: () => void }) {
  const t = textosUI[p.idioma];
  const planta = t.planta(plantaDe(p.hospital, p.nuevo.nodo));
  const aviso = `${t.consultaCambiada}. ${t.ahora}: ${t.nombreDestino(p.nuevo)}, ${planta}.`;
  // Se dice dos veces: es la información más importante de todo el recorrido.
  const repetir = useNarrador([aviso, aviso], p.idioma);
  useEffect(() => {
    const temporizador = setTimeout(p.onAceptar, ESPERA_CAMBIO * 1000);
    return () => clearTimeout(temporizador);
  }, []);
  return (
    <Marco
      idioma={p.idioma}
      pantalla={p.pantalla}
      clase="pantalla-cambio"
      cabecera={<span class="titulo-estado">{t.consultaCambiada}</span>}
      acciones={
        <>
          <button class="boton" onClick={repetir}>
            <IconoAltavoz />
            {t.repetir}
          </button>
          <button class="boton boton-principal" onClick={p.onAceptar} autoFocus>
            {t.aceptar}
          </button>
          <BotonAyuda idioma={p.idioma} onClick={p.onAyuda} />
        </>
      }
    >
      <div class="aviso aviso-cambio" role="alert">
        <IconoAtencion />
        <h1>{t.consultaCambiada}</h1>
        <p class="cambio-antes">
          {t.antes}: <s>{t.nombreDestino(p.anterior)}</s>
        </p>
        <p class="cambio-ahora">
          {t.ahora}: {t.nombreDestino(p.nuevo)} · {planta}
        </p>
      </div>
    </Marco>
  );
}

const IconoAtencion = () => (
  <svg width="150" height="150" viewBox="0 0 100 100" aria-hidden="true" class="icono-atencion">
    <path d="M50 6 L96 90 H4 Z" fill="#f2b300" stroke="#111" stroke-width="5" stroke-linejoin="round" />
    <rect x="45" y="34" width="10" height="32" rx="3" fill="#111" />
    <circle cx="50" cy="77" r="6" fill="#111" />
  </svg>
);

// --- Ayuda ----------------------------------------------------------------

export function AyudaVista(p: Comun & { ayuda: Ayuda | null; onCancelar: () => void }) {
  const t = textosUI[p.idioma];
  const enCamino = p.ayuda?.estado === 'en_camino';
  // Hasta que el servidor confirma el aviso no se dice que el personal lo sabe.
  const titulo = p.ayuda === null ? t.ayudaAvisando : enCamino ? t.ayudaEnCamino : t.ayudaAvisado;
  const frases = [titulo, t.ayudaQuedese];
  const repetir = useNarrador(frases, p.idioma);
  return (
    <Marco
      idioma={p.idioma}
      pantalla={p.pantalla}
      clase="pantalla-ayuda"
      cabecera={<span class="titulo-estado">{t.ayuda}</span>}
      acciones={
        <>
          <button class="boton" onClick={repetir}>
            <IconoAltavoz />
            {t.repetir}
          </button>
          <button class="boton" onClick={p.onCancelar}>
            {t.yaNoNecesito}
          </button>
        </>
      }
    >
      <div class="aviso" role="status" aria-live="assertive">
        <div class={enCamino ? 'ayuda-icono en-camino' : 'ayuda-icono'}>
          <IconoAyuda />
        </div>
        <h1>{titulo}</h1>
        <p>{t.ayudaQuedese}</p>
        <p class="ayuda-punto">
          {t.puntoInformacion} {p.pantalla.id}
        </p>
      </div>
    </Marco>
  );
}

// --- Avisos de error -----------------------------------------------------------

export type MotivoAviso = 'tarjeta' | 'sin_ruta' | 'conexion';

export function Aviso(p: Comun & { motivo: MotivoAviso; onVolver: () => void; onAyuda: () => void }) {
  const t = textosUI[p.idioma];
  const [titulo, que] =
    p.motivo === 'tarjeta'
      ? [t.tarjetaNoEncontrada, t.tarjetaNoEncontradaQue]
      : p.motivo === 'sin_ruta'
        ? [t.sinRutaAccesible, t.sinRutaAccesibleQue]
        : [t.sinConexion, t.sinConexionQue];
  const repetir = useNarrador([titulo, que], p.idioma);
  return (
    <Marco
      idioma={p.idioma}
      pantalla={p.pantalla}
      cabecera={<span class="titulo-estado">{t.planta(plantaDe(p.hospital, p.pantalla.nodo))}</span>}
      acciones={
        <>
          <button class="boton" onClick={p.onVolver}>
            {t.volver}
          </button>
          <button class="boton" onClick={repetir}>
            <IconoAltavoz />
            {t.repetir}
          </button>
          <BotonAyuda idioma={p.idioma} onClick={p.onAyuda} />
        </>
      }
    >
      <div class="aviso" role="alert">
        <IconoAtencion />
        <h1>{titulo}</h1>
        <p>{que}</p>
      </div>
    </Marco>
  );
}
