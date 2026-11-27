// Página del modelo 3D de la pantalla de orientación (?vista=modelo).
// Three.js se carga solo en esta página para no engordar la app de la pantalla.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { ControlEscena, ImagenPantalla, Persona, Vista } from './escena.ts';

const VISTAS: { id: Vista; nombre: string }[] = [
  { id: 'perspectiva', nombre: 'Perspectiva' },
  { id: 'frente', nombre: 'Frente' },
  { id: 'lateral', nombre: 'Lateral (hueco e inclinación)' },
  { id: 'repisa', nombre: 'Repisa de mandos' },
  { id: 'silla', nombre: 'Desde la silla de ruedas' },
  { id: 'pie', nombre: 'De pie' },
];
const IMAGENES: { id: ImagenPantalla; nombre: string }[] = [
  { id: 'reposo', nombre: 'Reposo' },
  { id: 'ruta', nombre: 'Ruta' },
  { id: 'cambio', nombre: 'Cambio de consulta' },
  { id: 'ayuda', nombre: 'Ayuda' },
];
const PERSONAS: { id: Persona; nombre: string }[] = [
  { id: 'silla', nombre: 'Silla de ruedas' },
  { id: 'pie', nombre: 'De pie (1,70 m)' },
  { id: 'ninguna', nombre: 'Ninguna' },
];

export function Modelo3D() {
  const lienzo = useRef<HTMLDivElement>(null);
  const control = useRef<ControlEscena | null>(null);
  const [cargando, setCargando] = useState(true);
  const [imagen, setImagen] = useState<ImagenPantalla>('ruta');
  const [persona, setPersona] = useState<Persona>('silla');
  const [etiquetas, setEtiquetas] = useState(true);
  const [cotas, setCotas] = useState(true);

  useEffect(() => {
    let vivo = true;
    import('./escena.ts').then(({ crearEscena }) => {
      if (!vivo || !lienzo.current) return;
      control.current = crearEscena(lienzo.current);
      setCargando(false);
    });
    return () => {
      vivo = false;
      control.current?.destruir();
    };
  }, []);

  useEffect(() => control.current?.ponerImagen(imagen), [imagen, cargando]);
  useEffect(() => control.current?.ponerPersona(persona), [persona, cargando]);
  useEffect(() => control.current?.verEtiquetas(etiquetas), [etiquetas, cargando]);
  useEffect(() => control.current?.verCotas(cotas), [cotas, cargando]);

  return (
    <div class="modelo">
      <div class="modelo-lienzo" ref={lienzo} />
      <aside class="modelo-controles">
        <h1>Pantalla de orientación · modelo 3D</h1>
        <p class="modelo-nota">Medidas reales. Arrastra para girar, rueda para acercar.</p>
        <h2>Vista</h2>
        <div class="modelo-botones">
          {VISTAS.map((v) => (
            <button onClick={() => control.current?.irAVista(v.id)}>{v.nombre}</button>
          ))}
        </div>
        <h2>Pantalla</h2>
        <div class="modelo-botones">
          {IMAGENES.map((i) => (
            <button aria-pressed={imagen === i.id} onClick={() => setImagen(i.id)}>
              {i.nombre}
            </button>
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
