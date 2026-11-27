// Narrador con la síntesis de voz del navegador (Web Speech API).
//
// En la pantalla real, Chromium se arranca en modo quiosco con
// --autoplay-policy=no-user-gesture-required para que pueda hablar sin que
// nadie toque antes la pantalla. En un navegador normal puede hacer falta
// pulsar "Repetir" la primera vez.

import type { Idioma } from '@orientacion/shared';

/** El valenciano usa las voces de catalán del sistema. */
const ETIQUETA_VOZ: Record<Idioma, string> = { es: 'es-ES', va: 'ca-ES', en: 'en-GB' };

export function hablar(frases: string[], idioma: Idioma): void {
  if (!('speechSynthesis' in window)) return;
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
    sintesis.speak(u);
  }
}

export function callar(): void {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
