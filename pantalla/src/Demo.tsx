// Demo que se reproduce sola (?vista=demo), pensada para quien presenta.
//
// Recorre el caso completo con subtítulos para el público: una paciente en
// silla de ruedas, un cambio de consulta mientras sube en el ascensor, una
// petición de ayuda, el ascensor averiado y otro paciente en valenciano.
// Funciona sin servidor: la API va en memoria (ver api.ts) y se usa la misma
// pantalla real (Kiosco), a la que se le "introducen" tarjetas y se le
// pulsan botones como lo haría una persona.

import { hospitalFicticio as H, idTramo, type Evento } from '@orientacion/shared';
import { useEffect, useRef, useState } from 'preact/hooks';
import { api, useEventos } from './api.ts';
import { Escenario } from './Escenario.tsx';
import { Kiosco } from './Kiosco.tsx';
import { textosUI } from './textos-ui.ts';
import { hayVoces, silenciar } from './voz.ts';

const t = textosUI.es;
const ID_ASCENSOR = idTramo(H.tramos.find((x) => x.tipo === 'ascensor')!);
const LUCIA = '10000001'; // silla de ruedas, consulta 1.03, castellano
const PERE = '10000002'; // sin problemas de movilidad, consulta 0.05, valenciano

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Resalta un botón de la pantalla como si se tocara y lo pulsa. */
async function tocar(selector: string): Promise<void> {
  const boton = document.querySelector<HTMLButtonElement>(`.demo-pantalla ${selector}`);
  if (!boton) return;
  boton.classList.add('demo-pulsado');
  await espera(700);
  boton.classList.remove('demo-pulsado');
  boton.click();
}

interface Paso {
  pantalla: string;
  titulo: string;
  texto: string;
  /** Qué ocurre al empezar el paso (después de mostrar la pantalla). */
  accion?: () => Promise<unknown> | void;
  /** Cuánto dura el paso, en milisegundos, antes de pasar al siguiente. */
  duracion: number;
}

const GUION: Paso[] = [
  {
    pantalla: 'P0-01',
    titulo: 'Pantalla de orientación en reposo',
    texto:
      'Junto a admisión. Muestra dónde está la persona y pide la tarjeta SIP. Hay una pantalla en cada punto donde hay que decidir hacia dónde ir.',
    duracion: 8000,
  },
  {
    pantalla: 'P0-01',
    titulo: 'Lucía introduce su tarjeta SIP',
    texto:
      'Lucía va en silla de ruedas a la consulta 1.03, en la planta 1. La pantalla no le da todo el recorrido: solo el primer tramo, hasta los ascensores, donde hay otra pantalla.',
    accion: () => api.simularTarjeta('P0-01', LUCIA),
    duracion: 13000,
  },
  {
    pantalla: 'P0-02',
    titulo: 'Vestíbulo de los ascensores',
    texto:
      'Lucía vuelve a introducir su tarjeta. Como va en silla de ruedas, la ruta usa el ascensor A, nunca la escalera. El tramo acaba en la pantalla de la planta 1.',
    accion: async () => {
      await espera(1500);
      await api.simularTarjeta('P0-02', LUCIA);
    },
    duracion: 13000,
  },
  {
    pantalla: 'P1-01',
    titulo: 'Mientras sube, cambian su consulta',
    texto:
      'El sistema de citas del hospital cambia la consulta de Lucía de la 1.03 a la 1.05. El cambio llega al momento a todas las pantallas.',
    accion: () => api.actualizarPaciente(LUCIA, { destino: 'consulta-1.05' }),
    duracion: 7000,
  },
  {
    pantalla: 'P1-01',
    titulo: 'La pantalla de la planta 1 la avisa',
    texto:
      'Al salir del ascensor, Lucía introduce su tarjeta. Lo primero que ve y oye es el cambio de consulta, antes de la ruta. Lo dice dos veces.',
    accion: () => api.simularTarjeta('P1-01', LUCIA),
    duracion: 10000,
  },
  {
    pantalla: 'P1-01',
    titulo: 'Camino a la nueva consulta',
    texto:
      'Lucía pulsa «Aceptar» y la pantalla le indica el camino a la consulta 1.05: flecha, pictograma, texto claro, mapa orientado hacia donde mira y voz.',
    accion: () => tocar('.boton-principal'),
    duracion: 11000,
  },
  {
    pantalla: 'P0-02',
    titulo: 'Alguien necesita ayuda',
    texto: 'En el vestíbulo, un visitante desorientado pulsa «Necesito ayuda». No hace falta identificarse.',
    accion: async () => {
      await espera(1500);
      await tocar('.boton-ayuda');
    },
    duracion: 9000,
  },
  {
    pantalla: 'P0-02',
    titulo: 'El personal responde',
    texto:
      'El aviso llega a la consola del puesto de información con el punto exacto (P0-02). Al pulsar «Voy», la pantalla le dice que alguien va de camino.',
    accion: async () => {
      const ayuda = (await api.estado()).ayudas.find((a) => a.pantalla === 'P0-02');
      if (ayuda) await api.actualizarAyuda(ayuda.id, 'en_camino');
    },
    duracion: 8000,
  },
  {
    pantalla: 'P0-02',
    titulo: 'Aviso resuelto',
    texto: 'Cuando el personal marca el aviso como resuelto, la pantalla vuelve al reposo y borra todo.',
    accion: async () => {
      const ayuda = (await api.estado()).ayudas.find((a) => a.pantalla === 'P0-02');
      if (ayuda) await api.actualizarAyuda(ayuda.id, 'cerrada');
    },
    duracion: 5000,
  },
  {
    pantalla: 'P0-02',
    titulo: 'Otro día: el ascensor está averiado',
    texto:
      'El personal marca el ascensor A como averiado. Lucía introduce su tarjeta: la pantalla no la manda por la escalera; le dice que no hay camino sin escaleras y le ofrece ayuda.',
    accion: async () => {
      await api.cambiarTramo(ID_ASCENSOR, true);
      await espera(1500);
      await api.simularTarjeta('P0-02', LUCIA);
    },
    duracion: 12000,
  },
  {
    pantalla: 'P0-03',
    titulo: 'En valenciano, y avisando de los escalones',
    texto:
      'Pere eligió valenciano al sacar su ticket y no tiene problemas de movilidad. Cada pantalla le habla en su idioma y le avisa de los escalones antes de radiología.',
    accion: async () => {
      await api.cambiarTramo(ID_ASCENSOR, false);
      await espera(1500);
      await api.simularTarjeta('P0-03', PERE);
    },
    duracion: 13000,
  },
  {
    pantalla: 'P0-03',
    titulo: 'Fin de la demostración',
    texto: 'Se puede volver a reproducir, o ver el plano completo del hospital y el modelo 3D de la pantalla.',
    duracion: 0,
  },
];

const nombreDestino = (id: string) => t.nombreDestino(H.destinos.find((d) => d.id === id)!);
const TICKETS: Record<string, string> = { [LUCIA]: 'A-001 (Lucía)', [PERE]: 'A-002 (Pere)' };
const hora = () => new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Traduce un evento del servidor a una línea legible para el público. */
function describir(e: Evento): string | null {
  switch (e.tipo) {
    case 'tarjeta':
      return `Lectura de tarjeta SIP en ${e.pantalla} · ticket ${TICKETS[e.sip] ?? e.sip}`;
    case 'paciente':
      return e.paciente.cambio && !e.paciente.cambio.avisado
        ? `Sistema de citas: ticket ${e.paciente.ticket} pasa de ${nombreDestino(e.paciente.cambio.anterior)} a ${nombreDestino(e.paciente.destino)}`
        : e.paciente.cambio?.avisado
          ? `Pantalla: cambio de consulta avisado al ticket ${e.paciente.ticket}`
          : null;
    case 'ayuda':
      return e.ayuda.estado === 'pendiente'
        ? `Consola del personal: aviso de ayuda en ${e.ayuda.pantalla}`
        : e.ayuda.estado === 'en_camino'
          ? `Personal: «Voy» a ${e.ayuda.pantalla}`
          : `Personal: aviso de ${e.ayuda.pantalla} resuelto`;
    case 'tramos':
      return e.cerrados.includes(ID_ASCENSOR) ? 'Mantenimiento: ascensor A averiado' : 'Mantenimiento: ascensor A en servicio';
  }
}

export function Demo() {
  const [indice, setIndice] = useState(0);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [conVoz, setConVoz] = useState(true);
  const [registro, setRegistro] = useState<{ hora: string; texto: string }[]>([]);
  const [ronda, setRonda] = useState(0); // fuerza a recrear la pantalla al reiniciar
  const [sinVoces, setSinVoces] = useState(false);
  const ejecutado = useRef(-1);
  const paso = GUION[indice]!;

  useEventos((e) => {
    // El estado inicial de "reiniciar" no interesa en el registro.
    if (e.tipo === 'tramos' && e.cerrados.length === 0 && ejecutado.current < 1) return;
    const texto = describir(e);
    if (texto) setRegistro((r) => [{ hora: hora(), texto }, ...r].slice(0, 12));
  });

  useEffect(() => silenciar(!conVoz), [conVoz]);
  useEffect(() => {
    hayVoces().then((hay) => setSinVoces(!hay));
  }, []);
  useEffect(() => () => silenciar(false), []);

  // Ejecuta la acción de cada paso una sola vez, cuando la pantalla ya está montada.
  useEffect(() => {
    if (ejecutado.current === indice) return;
    ejecutado.current = indice;
    const accion = paso.accion;
    if (!accion) return;
    const temporizador = setTimeout(() => void accion(), 600);
    return () => clearTimeout(temporizador);
  }, [indice, ronda]);

  // Avance automático.
  useEffect(() => {
    if (!reproduciendo) return;
    if (indice >= GUION.length - 1) {
      setReproduciendo(false);
      return;
    }
    const temporizador = setTimeout(() => setIndice((i) => i + 1), paso.duracion);
    return () => clearTimeout(temporizador);
  }, [reproduciendo, indice]);

  async function reiniciar(reproducir: boolean) {
    await api.reiniciar();
    ejecutado.current = -1;
    setRegistro([]);
    setIndice(0);
    setRonda((r) => r + 1);
    setReproduciendo(reproducir);
  }

  const fin = indice >= GUION.length - 1;

  return (
    <div class="demo">
      <header class="demo-subtitulo" aria-live="polite">
        <span class="demo-numero">
          {indice + 1} / {GUION.length}
        </span>
        <div>
          <h1>{paso.titulo}</h1>
          <p>{paso.texto}</p>
        </div>
      </header>

      <main class="demo-cuerpo">
        <section class="demo-pantalla" aria-label={`Pantalla ${paso.pantalla}`}>
          <Escenario clase="marco-demo">
            <Kiosco key={`${paso.pantalla}-${ronda}`} idPantalla={paso.pantalla} />
          </Escenario>
        </section>
        <aside class="demo-lateral">
          <h2>Dónde estamos</h2>
          <p class="demo-punto">
            Pantalla <strong>{paso.pantalla}</strong>
          </p>
          <h2>Lo que pasa por detrás</h2>
          {registro.length === 0 ? (
            <p class="demo-vacio">Aquí aparecen las lecturas de tarjeta, los cambios de cita y los avisos.</p>
          ) : (
            <ol class="demo-registro">
              {registro.map((r) => (
                <li>
                  <time>{r.hora}</time>
                  {r.texto}
                </li>
              ))}
            </ol>
          )}
        </aside>
      </main>

      <footer class="demo-controles">
        {fin ? (
          <button class="demo-boton principal" onClick={() => reiniciar(true)}>
            ↺ Volver a reproducir
          </button>
        ) : reproduciendo ? (
          <button class="demo-boton principal" onClick={() => setReproduciendo(false)}>
            ⏸ Pausa
          </button>
        ) : (
          <button class="demo-boton principal" onClick={() => setReproduciendo(true)}>
            ▶ {indice === 0 ? 'Reproducir demo' : 'Continuar'}
          </button>
        )}
        <button class="demo-boton" disabled={fin} onClick={() => setIndice((i) => Math.min(i + 1, GUION.length - 1))}>
          ⏭ Siguiente paso
        </button>
        <button class="demo-boton" onClick={() => reiniciar(false)}>
          ⏮ Reiniciar
        </button>
        <label class="demo-voz">
          <input type="checkbox" checked={conVoz} onChange={(e) => setConVoz(e.currentTarget.checked)} /> Voz de la pantalla
        </label>
        {sinVoces && (
          <span class="demo-sin-voces" role="alert" title="En Linux: instalar speech-dispatcher y espeak-ng y reiniciar el navegador.">
            ⚠ Este navegador no tiene voces instaladas: no se oirá la voz
          </span>
        )}
        <div class="demo-progreso" aria-hidden="true">
          {GUION.map((_, i) => (
            <span class={i < indice ? 'hecho' : i === indice ? 'actual' : ''} />
          ))}
        </div>
        <nav class="demo-enlaces">
          <a href="?vista=plano" target="plano">
            Plano completo
          </a>
          <a href="?vista=modelo" target="modelo">
            Modelo 3D
          </a>
        </nav>
      </footer>
    </div>
  );
}
