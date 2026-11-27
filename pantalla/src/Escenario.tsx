import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

const ANCHO = 1920;
const ALTO = 1080;

/** Escala el lienzo de 1920×1080 (pantalla de 24") para que quepa en su contenedor. */
export function Escenario({ children, clase }: { children: ComponentChildren; clase?: string }) {
  const marco = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(1);
  useEffect(() => {
    const el = marco.current!;
    const medir = () => setEscala(Math.min(el.clientWidth / ANCHO, el.clientHeight / ALTO));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);
  return (
    <div class={`marco ${clase ?? ''}`} ref={marco}>
      <div class="escenario" style={{ transform: `scale(${escala})` }}>
        {children}
      </div>
    </div>
  );
}
