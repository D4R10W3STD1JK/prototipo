// Pantalla de orientación completa: máquina de estados conectada al servidor.
//
//   reposo ──tarjeta SIP──▶ (cambio de consulta) ──▶ ruta
//     │                                              │
//     └──buscar un lugar──▶ ruta sin identificarse   └─ cambio en directo ─▶ cambio
//   cualquier estado ──"Necesito ayuda"──▶ ayuda ──personal cierra──▶ reposo
//
// Teclado físico (6 teclas + lector) simulado con el del ordenador:
//   dígitos + Intro = lectura de la tarjeta SIP (el lector escribe como un teclado)
//   R repetir · I idioma (pasa al siguiente) · + − volumen · H ayuda
//   Intro aceptar: solo sirve para decir «ya no necesito ayuda»
//   Esc retirar la tarjeta (volver al reposo)

import {
  esSipValida,
  hospitalFicticio as H,
  idTramo,
  Planificador,
  type Ayuda,
  type Destino,
  type Evento,
  type Idioma,
  type Paciente,
  type Perfil,
} from '@orientacion/shared';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { api, SinTicket, useEventos } from './api.ts';
import { AyudaVista, Aviso, Buscar, Cambio, Reposo, type MotivoAviso } from './Estados.tsx';
import { PantallaRuta } from './PantallaRuta.tsx';
import { ORDEN_IDIOMAS, textosUI } from './textos-ui.ts';
import { callar, cambiarVolumen, hablar } from './voz.ts';

type Estado =
  | { tipo: 'reposo' }
  | { tipo: 'buscar' }
  | { tipo: 'ruta'; paciente: Paciente | null; destino: string; perfil: Perfil }
  | { tipo: 'cambio'; paciente: Paciente }
  | { tipo: 'ayuda'; ayuda: Ayuda | null; volverA: Estado }
  | { tipo: 'aviso'; motivo: MotivoAviso };

/** Segundos sin interacción antes de avisar y antes de volver al reposo. */
const AVISO_INACTIVIDAD = 30;
const FIN_INACTIVIDAD = 45;
/** Tiempo máximo entre dígitos para considerarlos una misma lectura. */
const PAUSA_LECTOR_MS = 2000;

const destino = (id: string): Destino => H.destinos.find((d) => d.id === id)!;

export function Kiosco({
  idPantalla,
  alCambiarEstado,
}: {
  idPantalla: string;
  /** Aviso del estado actual (lo usa el modelo 3D para devolver la tarjeta). */
  alCambiarEstado?: (tipo: Estado['tipo']) => void;
}) {
  const pantalla = H.pantallas.find((p) => p.id === idPantalla);
  const [estado, setEstado] = useState<Estado>({ tipo: 'reposo' });
  const [idioma, setIdioma] = useState<Idioma>('es');
  const [cerrados, setCerrados] = useState<string[]>([]);
  const [sinEscaleras, setSinEscaleras] = useState(false);
  const [inactivo, setInactivo] = useState(0);
  const estadoRef = useRef(estado);
  estadoRef.current = estado;
  const idiomaRef = useRef(idioma);
  idiomaRef.current = idioma;

  const planificador = useMemo(() => {
    const p = new Planificador(H);
    for (const t of H.tramos) if (cerrados.includes(idTramo(t))) p.cerrarTramo(t);
    return p;
  }, [cerrados]);

  useEffect(() => {
    api.estado().then((e) => setCerrados(e.cerrados), () => undefined);
  }, []);

  const irA = (e: Estado) => {
    callar();
    setEstado(e);
  };
  // Al volver al reposo se olvida todo lo de la persona anterior, también el idioma.
  const reposo = () => {
    setSinEscaleras(false);
    setIdioma('es');
    irA({ tipo: 'reposo' });
  };

  async function identificar(sip: string) {
    if (!esSipValida(sip)) return irA({ tipo: 'aviso', motivo: 'tarjeta' });
    try {
      const p = await api.paciente(sip);
      setIdioma(p.idioma);
      if (p.cambio && !p.cambio.avisado) irA({ tipo: 'cambio', paciente: p });
      else irA({ tipo: 'ruta', paciente: p, destino: p.destino, perfil: p.perfil });
    } catch (e) {
      irA({ tipo: 'aviso', motivo: e instanceof SinTicket ? 'tarjeta' : 'conexion' });
    }
  }

  async function pedirAyuda() {
    const actual = estadoRef.current;
    if (actual.tipo === 'ayuda') return;
    const sip = actual.tipo === 'ruta' || actual.tipo === 'cambio' ? (actual.paciente?.sip ?? null) : null;
    irA({ tipo: 'ayuda', ayuda: null, volverA: actual });
    try {
      const ayuda = await api.pedirAyuda(idPantalla, sip);
      setEstado((e) => (e.tipo === 'ayuda' ? { ...e, ayuda } : e));
    } catch {
      // Sin conexión no se puede decir que el personal está avisado. En la
      // pantalla real, el botón físico llama además por el interfono.
      irA({ tipo: 'aviso', motivo: 'conexion' });
    }
  }

  function cancelarAyuda() {
    if (estadoRef.current.tipo !== 'ayuda') return;
    const { ayuda, volverA } = estadoRef.current;
    if (ayuda) api.actualizarAyuda(ayuda.id, 'cerrada').catch(() => undefined);
    irA(volverA.tipo === 'aviso' ? { tipo: 'reposo' } : volverA);
  }

  /** Idioma elegido en el reposo: se confirma en voz alta en ese idioma. */
  function elegirIdioma(i: Idioma) {
    setIdioma(i);
    hablar([textosUI[i].nombreIdioma], i);
  }

  /** Botón o tecla Idioma: pasa al siguiente idioma, en cualquier estado. */
  function siguienteIdioma() {
    const i = ORDEN_IDIOMAS[(ORDEN_IDIOMAS.indexOf(idiomaRef.current) + 1) % ORDEN_IDIOMAS.length]!;
    // En la ruta la pantalla vuelve a leer los pasos en el idioma nuevo;
    // en el resto de estados se confirma diciendo el nombre del idioma.
    if (estadoRef.current.tipo === 'ruta') cambiarIdioma(i);
    else elegirIdioma(i);
  }

  function cambiarIdioma(i: Idioma) {
    setIdioma(i);
    // El idioma queda asociado al ticket: las siguientes pantallas ya lo usan.
    const e = estadoRef.current;
    if (e.tipo === 'ruta' && e.paciente) api.actualizarPaciente(e.paciente.sip, { idioma: i }).catch(() => undefined);
  }

  // --- Eventos del servidor -------------------------------------------------
  useEventos((ev: Evento) => {
    const e = estadoRef.current;
    if (ev.tipo === 'tramos') setCerrados(ev.cerrados);
    if (ev.tipo === 'tarjeta' && ev.pantalla === idPantalla) identificar(ev.sip);
    if (ev.tipo === 'paciente' && e.tipo === 'ruta' && e.paciente?.sip === ev.paciente.sip) {
      // Cambio de consulta mientras la persona mira la pantalla.
      if (ev.paciente.cambio && !ev.paciente.cambio.avisado && ev.paciente.destino !== e.destino) {
        irA({ tipo: 'cambio', paciente: ev.paciente });
      }
    }
    if (ev.tipo === 'ayuda' && e.tipo === 'ayuda' && e.ayuda?.id === ev.ayuda.id) {
      if (ev.ayuda.estado === 'cerrada') reposo();
      else setEstado({ ...e, ayuda: ev.ayuda });
    }
  });

  // --- Teclado físico y lector de tarjetas -------------------------------------
  const lector = useRef({ digitos: '', ultimo: 0 });
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      setInactivo(0);
      const ahora = performance.now();
      const l = lector.current;
      if (/^\d$/.test(ev.key)) {
        if (ahora - l.ultimo > PAUSA_LECTOR_MS) l.digitos = '';
        l.digitos += ev.key;
        l.ultimo = ahora;
        return;
      }
      if (ev.key === 'Enter') {
        // Dígitos recientes: es el lector de tarjetas.
        const sip = ahora - l.ultimo <= PAUSA_LECTOR_MS ? l.digitos : '';
        l.digitos = '';
        if (sip) {
          ev.preventDefault();
          if (estadoRef.current.tipo !== 'ayuda') identificar(sip);
          return;
        }
        // Tecla Aceptar: su única función es «ya no necesito ayuda». Un Intro
        // real sobre un control ajeno a la pantalla (panel del modelo 3D) es de él.
        const foco = document.activeElement;
        const ajeno = ev.isTrusted && foco && foco !== document.body && !foco.closest('.escenario');
        if (estadoRef.current.tipo === 'ayuda' && !ajeno) {
          ev.preventDefault();
          cancelarAyuda();
        }
        return;
      }
      if (ev.key === 'Escape') return reposo();
      if (ev.key === 'h' || ev.key === 'H') return void pedirAyuda();
      if (ev.key === 'i' || ev.key === 'I') return siguienteIdioma();
      if (ev.key === '+' || ev.key === '-') {
        const v = cambiarVolumen(ev.key === '+' ? 0.1 : -0.1);
        hablar([`${Math.round(v * 100)} %`], idioma);
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [idioma]);

  // --- Inactividad: avisa a los 30 s y vuelve al reposo a los 45 s ---------------
  useEffect(() => {
    const tocar = () => setInactivo(0);
    window.addEventListener('pointerdown', tocar);
    const reloj = setInterval(() => setInactivo((s) => s + 1), 1000);
    return () => {
      window.removeEventListener('pointerdown', tocar);
      clearInterval(reloj);
    };
  }, []);
  useEffect(() => {
    if (estado.tipo === 'reposo' || estado.tipo === 'ayuda') return;
    if (inactivo === AVISO_INACTIVIDAD) hablar([textosUI[idioma].sigueAhi], idioma);
    if (inactivo >= FIN_INACTIVIDAD) reposo();
  }, [inactivo]);
  useEffect(() => setInactivo(0), [estado]);
  useEffect(() => alCambiarEstado?.(estado.tipo), [estado.tipo]);

  if (!pantalla) return <p class="error">Pantalla desconocida: {idPantalla}</p>;
  const comun = { hospital: H, pantalla, idioma };

  let vista;
  switch (estado.tipo) {
    case 'reposo':
      vista = <Reposo {...comun} onIdioma={elegirIdioma} onBuscar={() => irA({ tipo: 'buscar' })} onAyuda={pedirAyuda} />;
      break;
    case 'buscar':
      vista = (
        <Buscar
          {...comun}
          sinEscaleras={sinEscaleras}
          onSinEscaleras={setSinEscaleras}
          onElegir={(d) => irA({ tipo: 'ruta', paciente: null, destino: d.id, perfil: sinEscaleras ? 'accesible' : 'estandar' })}
          onVolver={reposo}
          onAyuda={pedirAyuda}
        />
      );
      break;
    case 'cambio': {
      const p = estado.paciente;
      vista = (
        <Cambio
          {...comun}
          anterior={destino(p.cambio?.anterior ?? p.destino)}
          nuevo={destino(p.destino)}
          onAceptar={() => {
            api.cambioAvisado(p.sip).catch(() => undefined);
            irA({ tipo: 'ruta', paciente: p, destino: p.destino, perfil: p.perfil });
          }}
          onAyuda={pedirAyuda}
        />
      );
      break;
    }
    case 'ruta': {
      const r = planificador.guiar(idPantalla, estado.destino, estado.perfil);
      vista = r.ok ? (
        <PantallaRuta
          hospital={H}
          guia={r.guia}
          idioma={idioma}
          onCambiarIdioma={siguienteIdioma}
          onAyuda={pedirAyuda}
        />
      ) : (
        <Aviso {...comun} motivo="sin_ruta" onVolver={reposo} onAyuda={pedirAyuda} />
      );
      break;
    }
    case 'ayuda':
      vista = <AyudaVista {...comun} ayuda={estado.ayuda} onCancelar={cancelarAyuda} />;
      break;
    case 'aviso':
      vista = <Aviso {...comun} motivo={estado.motivo} onVolver={reposo} onAyuda={pedirAyuda} />;
      break;
  }

  const avisoInactividad = estado.tipo !== 'reposo' && estado.tipo !== 'ayuda' && inactivo >= AVISO_INACTIVIDAD;
  return (
    <>
      {vista}
      {avisoInactividad && (
        <div class="superpuesto" role="alert">
          <p>{textosUI[idioma].sigueAhi}</p>
        </div>
      )}
    </>
  );
}
