// Estado "Ruta" de la pantalla de orientación (ver propuesta, "Interfaz de la
// pantalla"): destino siempre visible arriba, los pasos del tramo con flecha,
// pictograma y frase corta a la izquierda, el mapa orientado a la derecha y
// los botones en la franja inferior, al alcance desde una silla de ruedas.

import {
  pictogramaPaso,
  textoPaso,
  type Guia,
  type Hospital,
  type Idioma,
  type Paso,
} from '@orientacion/shared';
import { useEffect } from 'preact/hooks';
import { Flecha, Pictograma } from './iconos.tsx';
import { Mapa } from './Mapa.tsx';
import { textosUI } from './textos-ui.ts';
import { hablar } from './voz.ts';

interface Props {
  hospital: Hospital;
  guia: Guia;
  idioma: Idioma;
  onCambiarIdioma: () => void;
  onAyuda: () => void;
  onMovil: () => void;
}

const esCierre = (p: Paso) => p.tipo === 'llegada' || p.tipo === 'siguiente_pantalla';

export function PantallaRuta({ hospital, guia, idioma, onCambiarIdioma, onAyuda, onMovil }: Props) {
  const t = textosUI[idioma];
  const nodoDestino = hospital.nodos.find((n) => n.id === guia.destino.nodo)!;
  const pantallaNodo = hospital.nodos.find((n) => n.id === guia.pantalla.nodo)!;
  const conPasos = guia.perfil === 'visual';

  const movimientos = guia.pasos.filter((p) => !esCierre(p));
  const cierre = guia.pasos.find(esCierre)!;
  const frasesVoz = guia.pasos.map((p) => textoPaso(p, idioma, { conPasos }));
  const anuncioDestino = `${t.suDestino}: ${t.nombreDestino(guia.destino)}, ${t.planta(nodoDestino.planta)}.`;

  useEffect(() => {
    hablar([anuncioDestino, ...frasesVoz], idioma);
  }, [guia, idioma]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') hablar([anuncioDestino, ...frasesVoz], idioma);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [guia, idioma]);

  const plantaFinalTramo = guia.rutaTramo.nodos.at(-1)!.planta;
  const cambiaPlanta = plantaFinalTramo !== pantallaNodo.planta;
  const pasoCambio = guia.pasos.find((p) => p.tipo === 'cambiar_planta');
  const medioCambio = pasoCambio?.tipo === 'cambiar_planta' ? pasoCambio.medio : 'ascensor';
  // La sala de destino se resalta solo si este tramo llega hasta ella.
  const recintoDestino =
    guia.hasta.tipo === 'destino'
      ? (hospital.recintos.find((r) => r.destino === guia.destino.id)?.id ?? null)
      : null;

  const [primero, ...resto] = movimientos;
  // Con tres pasos o más se compacta el texto (nunca por debajo de 28 px).
  const denso = movimientos.length >= 3;

  return (
    <div class="pantalla" lang={idioma === 'va' ? 'ca' : idioma}>
      <header class="cabecera">
        <div class="destino">
          <span class="destino-etiqueta">{t.suDestino}</span>
          <span class="destino-nombre">{t.nombreDestino(guia.destino)}</span>
          <span class="destino-planta">{t.planta(nodoDestino.planta)}</span>
        </div>
        <div class="punto" aria-label={`${t.puntoInformacion} ${guia.pantalla.id}`}>
          <span class="punto-i" aria-hidden="true">
            i
          </span>
          {guia.pantalla.id}
        </div>
      </header>

      <main class="cuerpo">
        <section class={denso ? 'pasos denso' : 'pasos'} aria-live="polite">
          {primero && <PasoPrincipal paso={primero} idioma={idioma} denso={denso} />}
          {resto.length > 0 && (
            <ol class="pasos-siguientes">
              {resto.map((p, i) => (
                <PasoSecundario key={i} paso={p} idioma={idioma} denso={denso} />
              ))}
            </ol>
          )}
          <p class="cierre">
            <Pictograma clave={pictogramaPaso(cierre).referencia ?? 'pantalla'} tamano={56} />
            <span>
              <Frases texto={textoPaso(cierre, idioma)} />
            </span>
          </p>
        </section>

        <section class="mapa" aria-hidden="true">
          {cambiaPlanta && (
            <div class="mapa-aviso">
              <Pictograma clave={medioCambio} tamano={56} color="#fff" />
              <span>{t.planta(plantaFinalTramo)}</span>
            </div>
          )}
          <Mapa
            hospital={hospital}
            pantalla={guia.pantalla}
            tramo={guia.rutaTramo.nodos}
            recintoDestino={recintoDestino}
            textoUstedEstaAqui={t.ustedEstaAqui}
            nombreDestino={t.nombreDestino}
            ancho={800}
            alto={720}
          />
        </section>
      </main>

      <footer class="acciones">
        <button class="boton" onClick={() => hablar([anuncioDestino, ...frasesVoz], idioma)}>
          <IconoAltavoz />
          {t.repetir}
        </button>
        <button class="boton" onClick={onCambiarIdioma}>
          <IconoIdioma />
          {t.nombreIdioma}
        </button>
        <button class="boton" onClick={onMovil}>
          <IconoQR />
          {t.alMovil}
        </button>
        <button class="boton boton-ayuda" onClick={onAyuda}>
          <IconoAyuda />
          {t.ayuda}
        </button>
      </footer>
    </div>
  );
}

function PasoPrincipal({ paso, idioma, denso }: { paso: Paso; idioma: Idioma; denso: boolean }) {
  const pic = pictogramaPaso(paso);
  return (
    <div class="paso-principal">
      <div class="paso-flecha">
        <Flecha tipo={pic.flecha} tamano={denso ? 150 : 210} />
      </div>
      <div class="paso-contenido">
        {pic.referencia && (
          <div class="paso-pictograma">
            <Pictograma clave={pic.referencia} tamano={denso ? 84 : 120} />
          </div>
        )}
        <p class="paso-texto">
          <Frases texto={textoPaso(paso, idioma)} />
        </p>
      </div>
    </div>
  );
}

function PasoSecundario({ paso, idioma, denso }: { paso: Paso; idioma: Idioma; denso: boolean }) {
  const pic = pictogramaPaso(paso);
  return (
    <li class="paso-secundario">
      <Flecha tipo={pic.flecha} tamano={denso ? 64 : 84} />
      {pic.referencia && <Pictograma clave={pic.referencia} tamano={denso ? 52 : 64} />}
      <span>
        <Frases texto={textoPaso(paso, idioma)} />
      </span>
    </li>
  );
}

/** Una frase por línea: más fácil de leer que un párrafo que se corta a mitad. */
function Frases({ texto }: { texto: string }) {
  // Corta tras un punto seguido de mayúscula (no en "1.03").
  const frases = texto.split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚÀÈÒ])/);
  return (
    <>
      {frases.map((f, i) => (
        <span key={i} class="frase">
          {f.trim()}
        </span>
      ))}
    </>
  );
}

const IconoAltavoz = () => (
  <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
    <path d="M6 18 H16 L28 8 V40 L16 30 H6 Z" fill="currentColor" />
    <path d="M34 16 Q40 24 34 32 M38 10 Q48 24 38 38" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
  </svg>
);

const IconoIdioma = () => (
  <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="4" />
    <path d="M5 24 H43 M24 5 Q12 24 24 43 M24 5 Q36 24 24 43" fill="none" stroke="currentColor" stroke-width="3.5" />
  </svg>
);

const IconoQR = () => (
  <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
    <path d="M4 4 H20 V20 H4 Z M28 4 H44 V20 H28 Z M4 28 H20 V44 H4 Z" fill="none" stroke="currentColor" stroke-width="4" />
    <path d="M10 10 H14 V14 H10 Z M34 10 H38 V14 H34 Z M10 34 H14 V38 H10 Z M28 28 H34 V34 H28 Z M38 34 H44 V44 H34 V40 H38 Z" fill="currentColor" />
  </svg>
);

const IconoAyuda = () => (
  <svg width="52" height="52" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="12" r="6" fill="currentColor" />
    <path d="M12 22 L24 20 L36 22 M24 20 V32 M24 32 L16 44 M24 32 L32 44" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" />
  </svg>
);
