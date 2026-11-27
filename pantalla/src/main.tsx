// Arranque de la pantalla de orientación.
//
// Paso 2 del prototipo: estado "Ruta" con datos fijos, sin servidor. La ruta
// se calcula aquí mismo con el núcleo compartido a partir de la URL:
//   ?pantalla=P0-02&destino=consulta-1.03&perfil=accesible&idioma=es
// Sin parámetros se muestra un índice de escenarios de demostración.

import {
  hospitalFicticio,
  Planificador,
  type Idioma,
  type Perfil,
} from '@orientacion/shared';
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { PantallaRuta } from './PantallaRuta.tsx';
import { Plano } from './Plano.tsx';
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
      <h1>Pantalla de orientación · escenarios de demostración</h1>
      <p>
        <a href="?vista=plano">
          <strong>Plano completo del hospital</strong>
        </a>{' '}
        (para presentaciones: todas las plantas, pantallas y la ruta tramo a tramo).
      </p>
      <p>Cada enlace abre una pantalla del hospital ficticio con una ruta. Tecla R: repetir la voz.</p>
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
