// Narrador con la síntesis de voz del navegador (Web Speech API).
//
// En la pantalla real, Chromium se arranca en modo quiosco con
// --autoplay-policy=no-user-gesture-required para que pueda hablar sin que
// nadie toque antes la pantalla. En un navegador normal puede hacer falta
// pulsar "Repetir" la primera vez.

import type { Idioma } from '@orientacion/shared';
import { useEffect, useRef } from 'preact/hooks';

/** El valenciano usa las voces de catalán del sistema. */
const ETIQUETA_VOZ: Record<Idioma, string> = { es: 'es-ES', va: 'ca-ES', en: 'en-GB' };

let volumen = 0.8;
let silenciado = false;

/** Silencia o activa la voz (la demo permite quitarla). */
export function silenciar(valor: boolean): void {
  silenciado = valor;
  if (valor) callar();
}

export function hablar(frases: string[], idioma: Idioma): void {
  if (silenciado || !('speechSynthesis' in window)) return;
  const sintesis = window.speechSynthesis;
  sintesis.cancel();
  const lang = ETIQUETA_VOZ[idioma];
  const voz =
    sintesis.getVoices().find((v) => v.lang === lang) ??
    sintesis.getVoices().find((v) => v.lang.startsWith(lang.slice(0, 2)));
  for (const frase of frases) {
    const u = new SpeechSynthesisUtterance(frase);
    u.lang = lang;
    if (voz) u.voice = voz;
    u.rate = 0.9; // algo más lento de lo normal: lectura fácil
    u.volume = volumen;
    u.onerror = (e) => {
      // "interrupted" y "canceled" son normales: se corta una frase para decir otra.
      if (e.error !== 'interrupted' && e.error !== 'canceled') console.warn('Síntesis de voz:', e.error);
    };
    sintesis.speak(u);
  }
}

/**
 * ¿Tiene el navegador alguna voz instalada? En Linux depende de que estén
 * instalados speech-dispatcher y un motor de voz (espeak-ng, Piper…): sin
 * ellos el navegador "habla" en silencio, sin dar ningún error.
 * Las voces se cargan de forma asíncrona, así que se espera un poco.
 */
export function hayVoces(espera = 1500): Promise<boolean> {
  if (!('speechSynthesis' in window)) return Promise.resolve(false);
  const sintesis = window.speechSynthesis;
  if (sintesis.getVoices().length > 0) return Promise.resolve(true);
  return new Promise((resolver) => {
    const fin = setTimeout(() => resolver(sintesis.getVoices().length > 0), espera);
    sintesis.addEventListener(
      'voiceschanged',
      () => {
        clearTimeout(fin);
        resolver(sintesis.getVoices().length > 0);
      },
      { once: true },
    );
  });
}

export function callar(): void {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

/** Teclas + y − del teclado físico. Devuelve el volumen nuevo (0,2 a 1). */
export function cambiarVolumen(delta: number): number {
  volumen = Math.min(1, Math.max(0.2, Math.round((volumen + delta) * 10) / 10));
  return volumen;
}

/**
 * Dice las frases al mostrarse el estado y cada vez que cambian, y las repite
 * con la tecla R (tecla "Repetir" del teclado con relieve).
 */
export function useNarrador(frases: string[], idioma: Idioma): () => void {
  const actuales = useRef(frases);
  actuales.current = frases;
  const repetir = () => hablar(actuales.current, idioma);
  const clave = frases.join('|') + idioma;
  useEffect(() => {
    hablar(frases, idioma);
  }, [clave]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') repetir();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [clave]);
  return repetir;
}
