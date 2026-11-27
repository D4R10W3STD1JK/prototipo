// Modelo 3D interactivo de la pantalla de orientación (?vista=modelo).
//
// La pantalla del modelo es la app real (Kiosco) del punto P0-02: se puede
// tocar con el ratón. Las teclas de la repisa, el basculante de volumen y la
// seta de ayuda se pulsan con un clic, y la tarjeta SIP se ve entrar en el
// lector. Funciona sin servidor (API en memoria, como la demo).
// Three.js se carga solo en esta página para no engordar la app de la pantalla.

import { hospitalFicticio as H, idTramo, type Ayuda, type Evento } from '@orientacion/shared';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { api, useEventos } from '../api.ts';
import { Kiosco } from '../Kiosco.tsx';
import { textosUI } from '../textos-ui.ts';
import type { ControlEscena, Mando, Persona, Vista } from './escena.ts';

const PANTALLA = 'P0-02';
const ID_ASCENSOR = idTramo(H.tramos.find((x) => x.tipo === 'ascensor')!);

const PACIENTES = [
  { sip: '10000001', nombre: 'Lucía · silla de ruedas · castellano' },
  { sip: '10000002', nombre: 'Pere · sin dificultades · valenciano' },
  { sip: '10000003', nombre: 'Marta · baja visión · castellano' },
  { sip: '10000004', nombre: 'John · menor esfuerzo · inglés' },
  { sip: '99999999', nombre: 'Tarjeta sin cita' },
];
const CONSULTAS = H.destinos.filter((d) => d.tipo === 'consulta');

const VISTAS: { id: Vista; nombre: string }[] = [
  { id: 'uso', nombre: 'Usar la pantalla' },
  { id: 'perspectiva', nombre: 'Perspectiva' },
  { id: 'frente', nombre: 'Frente' },
  { id: 'lateral', nombre: 'Lateral' },
  { id: 'repisa', nombre: 'Repisa de mandos' },
  { id: 'silla', nombre: 'Desde la silla' },
  { id: 'pie', nombre: 'De pie' },
];
const PERSONAS: { id: Persona; nombre: string }[] = [
  { id: 'ninguna', nombre: 'Ninguna' },
  { id: 'silla', nombre: 'Silla de ruedas' },
  { id: 'pie', nombre: 'De pie (1,70 m)' },
];

/** Teclas del ordenador que simulan cada mando (ver Kiosco.tsx). */
const TECLA: Partial<Record<Mando, string>> = {
  repetir: 'r',
  anterior: 'ArrowLeft',
  siguiente: 'ArrowRight',
  volumen_menos: '-',
  volumen_mas: '+',
  ayuda: 'h',
};

const pulsarTecla = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

/** Tecla «Aceptar»: activa el botón seleccionado; si no hay ninguno, selecciona el primero. */
function aceptar(pantalla: HTMLElement) {
  const activo = document.activeElement;
  if (activo instanceof HTMLButtonElement && pantalla.contains(activo)) activo.click();
  else {
    document.body.classList.add('navegacion-teclado');
    pantalla.querySelector('button')?.focus();
  }
}

export function Modelo3D() {
  const lienzo = useRef<HTMLDivElement>(null);
  const control = useRef<ControlEscena | null>(null);
  const pantallaRef = useRef<HTMLElement | null>(null);
  const [cargando, setCargando] = useState(true);
  const [persona, setPersona] = useState<Persona>('ninguna');
  const [etiquetas, setEtiquetas] = useState(false);
  const [cotas, setCotas] = useState(false);
  const [sip, setSip] = useState(PACIENTES[0]!.sip);
  const [dentro, setDentro] = useState(false);
  const [moviendo, setMoviendo] = useState(false);
  const [ayudas, setAyudas] = useState<Ayuda[]>([]);
  const [averiado, setAveriado] = useState(false);
  const [consulta, setConsulta] = useState<string | null>(null);
  const estadoTarjeta = useRef({ dentro, moviendo, sip });
  estadoTarjeta.current = { dentro, moviendo, sip };

  async function tarjeta(entrar: boolean) {
    const e = estadoTarjeta.current;
    if (e.moviendo || e.dentro === entrar || !control.current) return;
    setMoviendo(true);
    if (!entrar) pulsarTecla('Escape'); // retirar la tarjeta: la pantalla vuelve al reposo
    await control.current.moverTarjeta(entrar);
    setDentro(entrar);
    setMoviendo(false);
    if (entrar) await api.simularTarjeta(PANTALLA, e.sip);
  }

  function alPulsar(m: Mando) {
    if (m === 'tarjeta') return void tarjeta(!estadoTarjeta.current.dentro);
    if (m === 'aceptar') return pantallaRef.current && aceptar(pantallaRef.current);
    const k = TECLA[m];
    if (k) pulsarTecla(k);
  }

  useEffect(() => {
    // La interfaz real se monta en un elemento aparte que la escena coloca en 3D.
    const el = document.createElement('div');
    el.className = 'escenario pantalla-3d';
    pantallaRef.current = el;
    // Como un lector motorizado: si la pantalla vuelve sola al reposo (aviso
    // resuelto, inactividad, tarjeta sin cita…), devuelve la tarjeta.
    const alCambiarEstado = (tipo: string) => {
      const e = estadoTarjeta.current;
      if (tipo === 'reposo' && e.dentro && !e.moviendo && control.current) {
        setMoviendo(true);
        control.current.moverTarjeta(false).then(() => {
          setDentro(false);
          setMoviendo(false);
        });
      }
    };
    render(<Kiosco idPantalla={PANTALLA} alCambiarEstado={alCambiarEstado} />, el);
    let vivo = true;
    import('./escena.ts').then(({ crearEscena }) => {
      if (!vivo || !lienzo.current) return;
      control.current = crearEscena(lienzo.current, el, alPulsar);
      setCargando(false);
    });
    api.estado().then((e) => setAyudas(e.ayudas));
    return () => {
      vivo = false;
      control.current?.destruir();
      render(null, el);
    };
  }, []);

  useEventos((e: Evento) => {
    if (e.tipo === 'ayuda')
      setAyudas((a) => [...a.filter((x) => x.id !== e.ayuda.id), ...(e.ayuda.estado === 'cerrada' ? [] : [e.ayuda])]);
    if (e.tipo === 'tramos') setAveriado(e.cerrados.includes(ID_ASCENSOR));
    if (e.tipo === 'paciente' && e.paciente.sip === sip) setConsulta(e.paciente.destino);
  });
  useEffect(() => {
    api.paciente(sip).then(
      (p) => setConsulta(p.destino),
      () => setConsulta(null),
    );
  }, [sip]);

  useEffect(() => control.current?.ponerPersona(persona), [persona, cargando]);
  useEffect(() => control.current?.verEtiquetas(etiquetas), [etiquetas, cargando]);
  useEffect(() => control.current?.verCotas(cotas), [cotas, cargando]);

  const cambiarConsulta = () => {
    const i = CONSULTAS.findIndex((d) => d.id === consulta);
    const siguiente = CONSULTAS[(i + 1) % CONSULTAS.length]!;
    api.actualizarPaciente(sip, { destino: siguiente.id });
  };
  const ayudaAbierta = ayudas.find((a) => a.pantalla === PANTALLA);
  const nombreConsulta = consulta ? textosUI.es.nombreDestino(H.destinos.find((d) => d.id === consulta)!) : null;

  return (
    <div class="modelo">
      <div class="modelo-lienzo" ref={lienzo} />
      <aside class="modelo-controles">
        <h1>Pantalla de orientación · modelo 3D</h1>
        <p class="modelo-nota">
          Medidas reales. La pantalla funciona: tócala con el ratón. También se pulsan las teclas de la repisa, la seta
          roja de ayuda y la tarjeta. Arrastra para girar, rueda para acercar.
        </p>

        <h2>Tarjeta SIP</h2>
        <select value={sip} disabled={dentro || moviendo} onChange={(e) => setSip(e.currentTarget.value)}>
          {PACIENTES.map((p) => (
            <option value={p.sip}>{p.nombre}</option>
          ))}
        </select>
        <button class="modelo-accion" disabled={moviendo || cargando} onClick={() => tarjeta(!dentro)}>
          {dentro ? 'Retirar la tarjeta' : 'Introducir la tarjeta'}
        </button>

        <h2>Simular el hospital</h2>
        {nombreConsulta && (
          <p class="modelo-nota">
            Su cita: <strong>{nombreConsulta}</strong>
          </p>
        )}
        <div class="modelo-botones">
          <button disabled={!nombreConsulta} onClick={cambiarConsulta}>
            Cambiar su consulta
          </button>
          {ayudaAbierta?.estado === 'pendiente' && (
            <button onClick={() => api.actualizarAyuda(ayudaAbierta.id, 'en_camino')}>Personal: «Voy»</button>
          )}
          {ayudaAbierta && <button onClick={() => api.actualizarAyuda(ayudaAbierta.id, 'cerrada')}>Personal: resuelto</button>}
        </div>
        <label>
          <input type="checkbox" checked={averiado} onChange={(e) => api.cambiarTramo(ID_ASCENSOR, e.currentTarget.checked)} />{' '}
          Ascensor A averiado
        </label>

        <h2>Vista</h2>
        <div class="modelo-botones">
          {VISTAS.map((v) => (
            <button onClick={() => control.current?.irAVista(v.id)}>{v.nombre}</button>
          ))}
        </div>
        <h2>Persona a escala</h2>
        <div class="modelo-botones">
          {PERSONAS.map((p) => (
            <button aria-pressed={persona === p.id} onClick={() => setPersona(p.id)}>
              {p.nombre}
            </button>
          ))}
        </div>
        <h2>Mostrar</h2>
        <label>
          <input type="checkbox" checked={etiquetas} onChange={(e) => setEtiquetas(e.currentTarget.checked)} /> Etiquetas
          de componentes
        </label>
        <label>
          <input type="checkbox" checked={cotas} onChange={(e) => setCotas(e.currentTarget.checked)} /> Cotas de altura
        </label>
        {cargando && <p>Cargando modelo…</p>}
      </aside>
    </div>
  );
}
