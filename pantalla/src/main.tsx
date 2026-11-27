// Arranque de la pantalla de orientación.
//
// Rutas de la app (según la URL):
//   ?pantalla=P0-02                     pantalla real, conectada al servidor
//   ?vista=panel                        panel de simulación y consola del personal
//   ?vista=plano                        plano completo, para presentaciones
//   ?vista=modelo                       modelo 3D del quiosco (Three.js)
//   ?pantalla=P0-02&destino=…&perfil=…  estado "Ruta" fijo, sin servidor
// Sin parámetros se muestra un índice.

import {
  hospitalFicticio,
  Planificador,
  type Idioma,
  type Perfil,
} from '@orientacion/shared';
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { PantallaRuta } from './PantallaRuta.tsx';
import { Kiosco } from './Kiosco.tsx';
import { Panel } from './Panel.tsx';
import { Plano } from './Plano.tsx';
import { Modelo3D } from './modelo/Modelo3D.tsx';
import { ORDEN_IDIOMAS } from './textos-ui.ts';
import './estilos.css';

const ANCHO = 1920;
const ALTO = 1080;

/** Escala el lienzo de 1920×1080 (pantalla de 24") para que quepa en cualquier ventana. */
function Escenario({ children }: { children: preact.ComponentChildren }) {
  const calcular = () => Math.min(window.innerWidth / ANCHO, window.innerHeight / ALTO);
  const [escala, setEscala] = useState(calcular);
  useEffect(() => {
    const alCambiar = () => setEscala(calcular());
    window.addEventListener('resize', alCambiar);
    return () => window.removeEventListener('resize', alCambiar);
  }, []);
  return (
    <div class="marco">
      <div class="escenario" style={{ transform: `scale(${escala})` }}>
        {children}
      </div>
    </div>
  );
}

const planificador = new Planificador(hospitalFicticio);

function App() {
  const q = new URLSearchParams(location.search);
  const pantalla = q.get('pantalla');
  const destino = q.get('destino');
  const perfil = (q.get('perfil') ?? 'estandar') as Perfil;
  const [idioma, setIdioma] = useState<Idioma>((q.get('idioma') as Idioma) ?? 'es');

  if (q.get('vista') === 'plano') return <Plano />;
  if (q.get('vista') === 'panel') return <Panel />;
  if (q.get('vista') === 'modelo') return <Modelo3D />;
  if (pantalla && !destino)
    return (
      <Escenario>
        <Kiosco idPantalla={pantalla} />
      </Escenario>
    );
  if (!pantalla || !destino) return <Indice />;

  const r = planificador.guiar(pantalla, destino, perfil);
  if (!r.ok) return <p class="error">No se puede calcular la ruta: {r.motivo}</p>;

  const siguienteIdioma = () =>
    setIdioma(ORDEN_IDIOMAS[(ORDEN_IDIOMAS.indexOf(idioma) + 1) % ORDEN_IDIOMAS.length]!);

  return (
    <Escenario>
      <PantallaRuta
        hospital={hospitalFicticio}
        guia={r.guia}
        idioma={idioma}
        onCambiarIdioma={siguienteIdioma}
        onAyuda={() => alert('Estado "Ayuda": se construye en un paso posterior.')}
        onMovil={() => alert('QR para el móvil: se construye en un paso posterior.')}
      />
    </Escenario>
  );
}

const ESCENARIOS: { titulo: string; pantalla: string; destino: string; perfil: Perfil; idioma?: Idioma }[] = [
  { titulo: 'Silla de ruedas a la consulta 1.03 · 1) entrada', pantalla: 'P0-01', destino: 'consulta-1.03', perfil: 'accesible' },
  { titulo: 'Silla de ruedas a la consulta 1.03 · 2) vestíbulo, ascensor', pantalla: 'P0-02', destino: 'consulta-1.03', perfil: 'accesible' },
  { titulo: 'Silla de ruedas a la consulta 1.03 · 3) planta 1', pantalla: 'P1-01', destino: 'consulta-1.03', perfil: 'accesible' },
  { titulo: 'Estándar a la consulta 1.03 desde el vestíbulo (escalera)', pantalla: 'P0-02', destino: 'consulta-1.03', perfil: 'estandar' },
  { titulo: 'Accesible a radiología (rampa)', pantalla: 'P0-03', destino: 'consulta-0.05', perfil: 'accesible' },
  { titulo: 'Estándar a radiología (escalones)', pantalla: 'P0-03', destino: 'consulta-0.05', perfil: 'estandar' },
  { titulo: 'Perfil visual a la consulta 1.07', pantalla: 'P1-01', destino: 'consulta-1.07', perfil: 'visual' },
  { titulo: 'Salida, en valenciano', pantalla: 'P0-01', destino: 'salida', perfil: 'estandar', idioma: 'va' },
  { titulo: 'Consulta 0.01, en inglés', pantalla: 'P0-01', destino: 'consulta-0.01', perfil: 'estandar', idioma: 'en' },
];

function Indice() {
  return (
    <main class="indice">
      <h1>Prototipo de pantallas de orientación</h1>
      <h2>Demo en vivo (necesita el servidor: npm run servidor)</h2>
      <ul>
        <li>
          <a href="?vista=panel">
            <strong>Panel de simulación y consola del personal</strong>
          </a>
          : desde aquí se abren las pantallas, se simula la tarjeta SIP y se cambian consultas.
        </li>
        {hospitalFicticio.pantallas.map((p) => (
          <li>
            <a href={`?pantalla=${p.id}`}>Pantalla {p.id}</a>
          </li>
        ))}
      </ul>
      <p class="indice-teclas">
        Teclado de la pantalla: dígitos + Intro = tarjeta SIP · R repetir · ← → moverse · Intro aceptar · + − volumen
        · H ayuda · Esc retirar la tarjeta.
      </p>
      <h2>Para presentaciones</h2>
      <p>
        <a href="?vista=plano">
          <strong>Plano completo del hospital</strong>
        </a>
        : todas las plantas, las pantallas y la ruta tramo a tramo.
      </p>
      <p>
        <a href="?vista=modelo">
          <strong>Modelo 3D de la pantalla con el lector</strong>
        </a>
        : medidas reales, persona en silla de ruedas y de pie, cotas de altura.
      </p>
      <h2>Estado "Ruta" fijo (sin servidor)</h2>
      <ul>
        {ESCENARIOS.map((e) => {
          const q = new URLSearchParams({ pantalla: e.pantalla, destino: e.destino, perfil: e.perfil, idioma: e.idioma ?? 'es' });
          return (
            <li key={q.toString()}>
              <a href={`?${q}`}>{e.titulo}</a>
            </li>
          );
        })}
      </ul>
    </main>
  );
}

render(<App />, document.getElementById('app')!);
