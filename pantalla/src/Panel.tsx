// Panel de simulación (sustituye a los sistemas del hospital en la demo) y
// consola del personal (recibe los avisos de "Necesito ayuda").
//
// En producción serían dos cosas distintas: el sistema de citas enviaría los
// cambios de consulta y la consola estaría en el puesto de información.

import {
  hospitalFicticio as H,
  idTramo,
  type Ayuda,
  type EstadoGeneral,
  type Paciente,
  type Perfil,
} from '@orientacion/shared';
import { useEffect, useState } from 'preact/hooks';
import { api, useEventos } from './api.ts';
import { textosUI } from './textos-ui.ts';

const t = textosUI.es;
const PERFILES: Record<Perfil, string> = {
  estandar: 'Estándar',
  accesible: 'Accesible',
  menor_esfuerzo: 'Menor esfuerzo',
  visual: 'Visual',
};
const ascensor = H.tramos.find((x) => x.tipo === 'ascensor')!;
const ID_ASCENSOR = idTramo(ascensor);

const nombreDestino = (id: string) => t.nombreDestino(H.destinos.find((d) => d.id === id)!);
const plantaPantalla = (id: string) =>
  t.planta(H.nodos.find((n) => n.id === H.pantallas.find((p) => p.id === id)!.nodo)!.planta);
const hora = (ms: number) => new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function Panel() {
  const [estado, setEstado] = useState<EstadoGeneral | null>(null);
  const [conectado, setConectado] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recargar = () =>
    api.estado().then(
      (e) => {
        setEstado(e);
        setError(null);
      },
      () => setError('No se puede contactar con el servidor. ¿Está arrancado (npm run servidor)?'),
    );
  useEffect(() => {
    recargar();
  }, []);
  useEventos(
    (ev) => {
      setEstado((e) => {
        if (!e) return e;
        if (ev.tipo === 'paciente') return { ...e, pacientes: e.pacientes.map((p) => (p.sip === ev.paciente.sip ? ev.paciente : p)) };
        if (ev.tipo === 'tramos') return { ...e, cerrados: ev.cerrados };
        if (ev.tipo === 'ayuda') {
          const resto = e.ayudas.filter((a) => a.id !== ev.ayuda.id);
          return { ...e, ayudas: ev.ayuda.estado === 'cerrada' ? resto : [...resto, ev.ayuda] };
        }
        return e;
      });
    },
    (c) => {
      setConectado(c);
      if (c) recargar();
    },
  );

  const accion = (p: Promise<unknown>) => p.catch((e: unknown) => setError(String(e)));

  return (
    <div class="panel">
      <header class="panel-cabecera">
        <h1>Panel de simulación y consola del personal</h1>
        <span class={conectado ? 'panel-estado ok' : 'panel-estado'}>{conectado ? 'Conectado' : 'Sin conexión'}</span>
        <button onClick={() => accion(api.reiniciar())}>Reiniciar la demo</button>
      </header>
      {error && <p class="panel-error">{error}</p>}

      <section class="panel-bloque">
        <h2>Abrir las pantallas</h2>
        <p>Cada pantalla en su ventana (o en una tablet). Pulsa F11 para verla a pantalla completa.</p>
        <div class="panel-botones">
          {H.pantallas.map((p) => (
            <a class="panel-enlace" href={`?pantalla=${p.id}`} target={`pantalla-${p.id}`}>
              {p.id} · {plantaPantalla(p.id)}
            </a>
          ))}
          <a class="panel-enlace" href="?vista=plano" target="plano">
            Plano completo
          </a>
        </div>
      </section>

      <section class="panel-bloque panel-ayuda">
        <h2>Avisos de ayuda {estado && estado.ayudas.length > 0 && <span class="panel-contador">{estado.ayudas.length}</span>}</h2>
        {!estado || estado.ayudas.length === 0 ? (
          <p>No hay avisos abiertos.</p>
        ) : (
          <ul>
            {[...estado.ayudas]
              .sort((a, b) => a.creada - b.creada)
              .map((a) => (
                <AvisoAyuda ayuda={a} pacientes={estado.pacientes} onEstado={(e) => accion(api.actualizarAyuda(a.id, e))} />
              ))}
          </ul>
        )}
      </section>

      <section class="panel-bloque">
        <h2>Pacientes de prueba</h2>
        <p>
          «Leer tarjeta» simula que el paciente introduce su SIP en esa pantalla. También se puede teclear la SIP en la
          ventana de la pantalla y pulsar Intro.
        </p>
        <table class="panel-tabla">
          <thead>
            <tr>
              <th>SIP</th>
              <th>Ticket</th>
              <th>Consulta (cambiarla = cambio en directo)</th>
              <th>Perfil</th>
              <th>Aviso de cambio</th>
              <th>Leer tarjeta en</th>
            </tr>
          </thead>
          <tbody>
            {estado?.pacientes.map((p) => (
              <FilaPaciente paciente={p} accion={accion} />
            ))}
          </tbody>
        </table>
      </section>

      <section class="panel-bloque">
        <h2>Incidencias</h2>
        <label class="panel-check">
          <input
            type="checkbox"
            checked={estado?.cerrados.includes(ID_ASCENSOR) ?? false}
            onChange={(e) => accion(api.cambiarTramo(ID_ASCENSOR, e.currentTarget.checked))}
          />
          Ascensor {ascensor.nombre} averiado
        </label>
        <p>Con el ascensor averiado no hay camino sin escaleras a la planta 1: la pantalla lo dice y ofrece ayuda.</p>
      </section>
    </div>
  );
}

function FilaPaciente({ paciente: p, accion }: { paciente: Paciente; accion: (x: Promise<unknown>) => void }) {
  return (
    <tr>
      <td>
        <code>{p.sip}</code>
      </td>
      <td>{p.ticket}</td>
      <td>
        <select value={p.destino} onChange={(e) => accion(api.actualizarPaciente(p.sip, { destino: e.currentTarget.value }))}>
          {H.destinos
            .filter((d) => d.tipo === 'consulta')
            .map((d) => (
              <option value={d.id}>{nombreDestino(d.id)}</option>
            ))}
        </select>
      </td>
      <td>
        <select value={p.perfil} onChange={(e) => accion(api.actualizarPaciente(p.sip, { perfil: e.currentTarget.value as Perfil }))}>
          {Object.entries(PERFILES).map(([id, nombre]) => (
            <option value={id}>{nombre}</option>
          ))}
        </select>
      </td>
      <td>
        {p.cambio
          ? p.cambio.avisado
            ? `Avisado (antes ${nombreDestino(p.cambio.anterior)})`
            : `Pendiente (antes ${nombreDestino(p.cambio.anterior)})`
          : '—'}
      </td>
      <td class="panel-botones">
        {H.pantallas.map((pa) => (
          <button onClick={() => accion(api.simularTarjeta(pa.id, p.sip))}>{pa.id}</button>
        ))}
      </td>
    </tr>
  );
}

function AvisoAyuda({
  ayuda: a,
  pacientes,
  onEstado,
}: {
  ayuda: Ayuda;
  pacientes: Paciente[];
  onEstado: (e: 'en_camino' | 'cerrada') => void;
}) {
  const paciente = a.sip ? pacientes.find((p) => p.sip === a.sip) : undefined;
  return (
    <li class={a.estado === 'pendiente' ? 'aviso-ayuda pendiente' : 'aviso-ayuda'}>
      <div>
        <strong>
          Pantalla {a.pantalla} · {plantaPantalla(a.pantalla)}
        </strong>
        <span>
          {a.estado === 'pendiente' ? 'Pendiente' : 'Alguien va de camino'} · desde las {hora(a.creada)}
        </span>
        {paciente && (
          <span>
            Ticket {paciente.ticket} · va a {nombreDestino(paciente.destino)} · perfil {PERFILES[paciente.perfil].toLowerCase()} · idioma{' '}
            {textosUI[paciente.idioma].nombreIdioma}
          </span>
        )}
      </div>
      <div class="panel-botones">
        {a.estado === 'pendiente' && <button onClick={() => onEstado('en_camino')}>Voy</button>}
        <button onClick={() => onEstado('cerrada')}>Resuelto</button>
      </div>
    </li>
  );
}
